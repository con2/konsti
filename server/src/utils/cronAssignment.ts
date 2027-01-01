import { randomUUID } from "node:crypto";
import {
  addMilliseconds,
  addMinutes,
  isAfter,
  isBefore,
  subMinutes,
} from "date-fns";
import { eventConfig } from "shared/config/eventConfig";
import { MongoDbError } from "shared/types/api/errors";
import { serverConfig } from "server/config/serverConfig";
import { runAssignment } from "server/features/assignment/run-assignment/runAssignment";
import { getDynamicStartTime } from "server/features/assignment/utils/getDynamicStartTime";
import {
  acquireAssignmentLock,
  releaseAssignmentLock,
  setAssignmentLastRun,
} from "server/features/settings/settingsRepository";
import {
  cronJobsStopped,
  getCronJobsStopSignal,
  getNextRun,
  getServerInstanceStatus,
} from "server/utils/cronInstance";
import { PROGRAM_UPDATE_JOB_NAME } from "server/utils/cronProgramUpdate";
import { logger } from "server/utils/logger";
import { sleep } from "server/utils/sleep";

// Retry delays start short, since a failure worth retrying is usually a blip of seconds
const ASSIGNMENT_FIRST_RETRY_DELAYS_MS = [5, 15, 30].map((seconds) => {
  return seconds * 1000;
});
const ASSIGNMENT_RETRY_DELAY_MS = 60 * 1000;
const ASSIGNMENT_RUN_MARGIN_MINUTES = 5;
const SHUTDOWN_TICK_WAIT_MS = 15 * 1000;
// Room for the last start attempt to reach the lock before the update checks it
const PROGRAM_UPDATE_MARGIN_MINUTES = 1;

type AssignmentStart =
  | { status: "started"; lockToken: string }
  | { status: "stopped" }
  | { status: "unavailable" };

// Waits out the delay for the next attempt, and says whether to make it
type WaitForRetry = () => Promise<boolean>;

let assignmentTickInFlight: Promise<void> | undefined;

const settle = async (tick: Promise<void>): Promise<void> => {
  try {
    await tick;
  } catch {
    // The tick's own failure is logged by the cronjob's error handler
  }
};

// A shutdown waits for this before closing the database, so a lottery tick still running or
// waiting to retry can give up its start time and release its lock while it still can. Bounded
// well inside the pod's 30-second grace period, which the shutdown still has to close in.
export const waitForAssignmentTick = async (): Promise<void> => {
  if (!assignmentTickInFlight) {
    return;
  }
  const timeout = new AbortController();
  await Promise.race([
    settle(assignmentTickInFlight),
    sleep(SHUTDOWN_TICK_WAIT_MS, timeout.signal),
  ]);
  timeout.abort();
};

const tryStartAssignment = async (
  lockToken: string,
): Promise<AssignmentStart> => {
  const instanceStatus = await getServerInstanceStatus();
  if (instanceStatus === "unavailable") {
    return { status: "unavailable" };
  }
  if (instanceStatus === "notLatest") {
    return { status: "stopped" };
  }

  logger.info("Check if assignment already running...");
  const lockResult = await acquireAssignmentLock(lockToken);
  if (!lockResult.ok) {
    if (lockResult.error === MongoDbError.ASSIGNMENT_LOCK_HELD) {
      logger.error(new Error("Auto assignment already running, stop"));
      return { status: "stopped" };
    }
    logger.error(
      new Error(
        `***** Auto assignment failed trying to acquire assignment lock: ${lockResult.error}`,
      ),
    );
    return { status: "unavailable" };
  }

  return { status: "started", lockToken: lockResult.value };
};

// The scheduled program update would find the lock free while a failed start waits to retry,
// so retrying stops a margin before it is due. Direct sign-up opening is the outer limit, for when
// no program update is scheduled.
const getLastRetryTime = (): Date => {
  const beforeDirectSignup = addMinutes(
    new Date(),
    eventConfig.get().phaseGap - ASSIGNMENT_RUN_MARGIN_MINUTES,
  );
  const nextProgramUpdate = getNextRun(PROGRAM_UPDATE_JOB_NAME);
  const beforeProgramUpdate =
    nextProgramUpdate &&
    subMinutes(nextProgramUpdate, PROGRAM_UPDATE_MARGIN_MINUTES);
  return beforeProgramUpdate &&
    isBefore(beforeProgramUpdate, beforeDirectSignup)
    ? beforeProgramUpdate
    : beforeDirectSignup;
};

// Whether to try again, having waited out the delay for this attempt
const waitBeforeRetry = async (
  attempt: number,
  lastRetryTime: Date,
  assignmentTime: string,
): Promise<boolean> => {
  const abandonIfStopped = (): boolean => {
    if (!cronJobsStopped()) {
      return false;
    }
    logger.error(
      new Error(
        `***** Auto assignment abandoned start time ${assignmentTime} as cronjobs stopped. If a lottery was due, run it manually before direct sign-up opens`,
      ),
    );
    return true;
  };

  if (abandonIfStopped()) {
    return false;
  }
  const delayMs =
    ASSIGNMENT_FIRST_RETRY_DELAYS_MS[attempt] ?? ASSIGNMENT_RETRY_DELAY_MS;
  if (isAfter(addMilliseconds(new Date(), delayMs), lastRetryTime)) {
    logger.error(
      new Error(
        `***** Auto assignment gave up on start time ${assignmentTime}. If a lottery was due, run it manually before direct sign-up opens`,
      ),
    );
    return false;
  }

  logger.warn(
    `Auto assignment for start time ${assignmentTime} did not complete, retrying in ${delayMs / 1000}s`,
  );
  await sleep(delayMs, getCronJobsStopSignal());
  return !abandonIfStopped();
};

// One deadline and one attempt count for the whole tick, shared by the start and run retries
const createRetryWait = (assignmentTime: string): WaitForRetry => {
  const lastRetryTime = getLastRetryTime();
  let attempt = 0;
  return async () => {
    const retry = await waitBeforeRetry(attempt, lastRetryTime, assignmentTime);
    attempt++;
    return retry;
  };
};

const startAssignment = async (
  lockToken: string,
  waitForRetry: WaitForRetry,
): Promise<boolean> => {
  let assignmentStart = await tryStartAssignment(lockToken);
  while (assignmentStart.status === "unavailable") {
    if (!(await waitForRetry())) {
      return false;
    }
    assignmentStart = await tryStartAssignment(lockToken);
  }
  return assignmentStart.status === "started";
};

// Taking the lock again restarts its time, and an attempt runs only once that has worked, so no
// attempt runs on a lock gone stale
const retakeLockForRetry = async (
  lockToken: string,
  assignmentTime: string,
  waitForRetry: WaitForRetry,
): Promise<boolean> => {
  while (await waitForRetry()) {
    const lockRefreshResult = await acquireAssignmentLock(lockToken);
    if (lockRefreshResult.ok) {
      return true;
    }
    if (lockRefreshResult.error === MongoDbError.ASSIGNMENT_LOCK_HELD) {
      logger.error(
        new Error(
          `***** Auto assignment lost its lock to another run, stopped retrying start time ${assignmentTime}`,
        ),
      );
      return false;
    }
  }
  return false;
};

const runAssignmentOnce = async (assignmentTime: string): Promise<boolean> => {
  const runAssignmentResult = await runAssignment({
    assignmentAlgorithm: eventConfig.get().assignmentAlgorithm,
    assignmentTime,
    assignmentDelay: serverConfig.get().autoAssignDelay,
  });
  if (!runAssignmentResult.ok) {
    logger.warn(
      `Auto assignment for start time ${assignmentTime} failed: ${runAssignmentResult.error}`,
    );
  }
  return runAssignmentResult.ok;
};

export const autoAssignAttendees = async (): Promise<void> => {
  const tick = runAssignmentTick();
  assignmentTickInFlight = tick;
  try {
    await tick;
  } finally {
    if (assignmentTickInFlight === tick) {
      assignmentTickInFlight = undefined;
    }
  }
};

const runAssignmentTick = async (): Promise<void> => {
  logger.info("----> Auto assign attendees");

  // Resolved once because a retry must lottery the start time this tick was due, and a later
  // clock reading names a different one
  const assignmentTimeResult = await getDynamicStartTime();
  if (!assignmentTimeResult.ok) {
    logger.error(
      new Error(
        `***** Auto assignment failed resolving its start time: ${assignmentTimeResult.error}`,
      ),
    );
    return;
  }
  const assignmentTime = assignmentTimeResult.value;
  // One token for the whole tick, so a retry recognizes a lock its own earlier attempt took
  const lockToken = randomUUID();
  const waitForRetry = createRetryWait(assignmentTime);

  // The lock is released on every way out, the starting ones included: a lost reply can leave
  // this tick holding a lock it never heard it took
  try {
    if (!(await startAssignment(lockToken, waitForRetry))) {
      return;
    }

    logger.info("Auto assignment not running, continue");

    // A run that returns an error is retried whole, since a run is built to be run again after
    // failing at any point. The lock stays held between attempts, which keeps a program update out.
    while (!(await runAssignmentOnce(assignmentTime))) {
      if (
        !(await retakeLockForRetry(lockToken, assignmentTime, waitForRetry))
      ) {
        return;
      }
    }

    await setAssignmentLastRun(new Date().toISOString());

    logger.info("***** Automatic attendee assignment completed");
  } catch (error) {
    // Not retried: database failures come back as error results, so what throws is a bug or an
    // input the algorithm rejects, which would fail every attempt the same way
    logger.error(
      new Error(
        `***** Auto assignment for start time ${assignmentTime} threw. If a lottery was due, run it manually before direct sign-up opens`,
        { cause: error },
      ),
    );
  } finally {
    await releaseAssignmentLock(lockToken);
  }
};
