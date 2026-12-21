import { randomUUID } from "node:crypto";
import {
  addMilliseconds,
  addMinutes,
  addSeconds,
  subMinutes,
  subSeconds,
} from "date-fns";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { eventConfig } from "shared/config/eventConfig";
import { PostUpdateProgramItemsResponse } from "shared/types/api/programItems";
import { serverConfig } from "server/config/serverConfig";
import { runAssignment } from "server/features/assignment/run-assignment/runAssignment";
import { updateProgramItems } from "server/features/program-item/programItemService";
import {
  ASSIGNMENT_LOCK_STALE_TIMEOUT_MINUTES,
  acquireAssignmentLock,
  findOrCreateSettings,
  getLatestServerStartTime,
  isAssignmentInProgress,
  releaseAssignmentLock,
  saveSettings,
} from "server/features/settings/settingsRepository";
import {
  cronTestTime,
  databaseUnavailable,
  useCronTestServer,
} from "server/test/utils/cronTestServer";
import { mockNotificationQueue } from "server/test/utils/mockNotificationQueue";
import { unsafelyUnwrap } from "server/test/utils/unsafelyUnwrapResult";
import { startCronJobs } from "server/utils/cron";
import {
  autoAssignAttendees,
  waitForAssignmentTick,
} from "server/utils/cronAssignment";
import { stopCronJobs } from "server/utils/cronInstance";
import { logger } from "server/utils/logger";
import { sleep } from "server/utils/sleep";

const previousJobFinished = 31; // Seconds since last run

const infoLoggerSpy = vi.spyOn(logger, "info");
const errorLoggerSpy = vi.spyOn(logger, "error");

const { mockNotificationQueueModule } = await vi.hoisted(
  () => import("server/test/utils/mockNotificationQueueModule"),
);
vi.mock(import("server/utils/notificationQueue"), mockNotificationQueueModule);

vi.mock(import("server/utils/sleep"), () => ({ sleep: vi.fn() }));

vi.mock(
  import("server/features/assignment/run-assignment/runAssignment"),
  async (importOriginal) => {
    const original = await importOriginal();
    return { ...original, runAssignment: vi.fn(original.runAssignment) };
  },
);

vi.mock(
  import("server/features/settings/settingsRepository"),
  async (importOriginal) => {
    const original = await importOriginal();
    return {
      ...original,
      getLatestServerStartTime: vi.fn(original.getLatestServerStartTime),
      acquireAssignmentLock: vi.fn(original.acquireAssignmentLock),
      releaseAssignmentLock: vi.fn(original.releaseAssignmentLock),
    };
  },
);

const { runAssignment: actualRunAssignment } = await vi.importActual<
  typeof import("server/features/assignment/run-assignment/runAssignment")
>("server/features/assignment/run-assignment/runAssignment");
const { acquireAssignmentLock: actualAcquireAssignmentLock } =
  await vi.importActual<
    typeof import("server/features/settings/settingsRepository")
  >("server/features/settings/settingsRepository");

// The clock is frozen, so a retry only moves it forward through its delay
const advanceClockOnSleep = (): void => {
  vi.mocked(sleep).mockImplementation((ms: number) => {
    vi.setSystemTime(addMilliseconds(new Date(), ms));
    return Promise.resolve();
  });
};

// Runs two ticks whose lock requests meet, and returns whether the lock was still held during
// the winning run once the losing tick had finished
const runTwoTicksTogether = async (): Promise<boolean | undefined> => {
  // A retrying tick then reaches its deadline rather than looping until the test times out
  advanceClockOnSleep();
  const bothAsking = Promise.withResolvers<undefined>();
  const losingTickDone = Promise.withResolvers<undefined>();
  // Each tick asks with its own token, so a retry of one tick can't stand in for the other
  const askingTokens = new Set<string>();
  vi.mocked(acquireAssignmentLock).mockImplementation(
    async (lockToken = randomUUID()) => {
      askingTokens.add(lockToken);
      if (askingTokens.size === 2) {
        bothAsking.resolve(undefined);
      }
      await bothAsking.promise;
      return await actualAcquireAssignmentLock(lockToken);
    },
  );
  let lockHeldDuringRun: boolean | undefined;
  vi.mocked(runAssignment).mockImplementationOnce(async (params) => {
    await losingTickDone.promise;
    lockHeldDuringRun = unsafelyUnwrap(await isAssignmentInProgress());
    return await actualRunAssignment(params);
  });
  const runTick = async (): Promise<void> => {
    try {
      await autoAssignAttendees();
    } finally {
      // A tick that stops before asking, or throws, would otherwise leave the other one waiting
      // until the test times out, rather than failing its assertions
      bothAsking.resolve(undefined);
      losingTickDone.resolve(undefined);
    }
  };

  await Promise.all([runTick(), runTick()]);
  return lockHeldDuringRun;
};

useCronTestServer();

beforeEach(() => {
  mockNotificationQueue();
});

afterEach(() => {
  infoLoggerSpy.mockClear();
  errorLoggerSpy.mockClear();
  vi.mocked(sleep).mockReset();
  vi.mocked(getLatestServerStartTime).mockReset();
  vi.mocked(acquireAssignmentLock).mockReset();
  vi.mocked(runAssignment).mockReset();
  vi.mocked(releaseAssignmentLock).mockReset();
});

describe("Assignment cronjob", () => {
  test("should run assignment and set assignmentLastRun time", async () => {
    const oldTime = subSeconds(
      new Date(cronTestTime),
      previousJobFinished,
    ).toISOString();
    await saveSettings({ assignmentLastRun: oldTime });

    await autoAssignAttendees();

    expect(infoLoggerSpy).toHaveBeenCalledWith(
      "Auto assignment not running, continue",
    );
    expect(infoLoggerSpy).toHaveBeenCalledWith(
      "***** Automatic attendee assignment completed",
    );

    const settings = unsafelyUnwrap(await findOrCreateSettings());
    expect(settings.assignmentLastRun).toEqual(cronTestTime);
  });

  test("should not run assignment if assignment is already running", async () => {
    // Another run holds the in-progress lock
    await acquireAssignmentLock();

    await autoAssignAttendees();

    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error("Auto assignment already running, stop"),
    );
    expect(infoLoggerSpy).not.toHaveBeenCalledWith(
      "***** Automatic attendee assignment completed",
    );
    expect(sleep).not.toHaveBeenCalled();
  });

  describe("when the database is unavailable", () => {
    const phaseGap = 15;
    const dueStartTime = (): string => {
      return addMinutes(
        new Date(cronTestTime),
        eventConfig.get().directSignupPhaseStart,
      ).toISOString();
    };

    beforeEach(() => {
      vi.spyOn(eventConfig, "get").mockReturnValue({
        ...eventConfig.get(),
        phaseGap,
      });
      // The real clock, which is the one that moves on between attempts
      vi.spyOn(serverConfig, "get").mockReturnValue({
        ...serverConfig.get(),
        useTestTime: false,
        autoAssignDelay: 0,
        useLocalProgramFile: true,
        localKompassiFile: "program-ropecon-2025.json",
      });
      advanceClockOnSleep();
    });

    test("should retry a failed server instance check and lottery the start time the tick was due", async () => {
      vi.mocked(getLatestServerStartTime).mockResolvedValueOnce(
        databaseUnavailable,
      );

      await autoAssignAttendees();

      expect(sleep).toHaveBeenCalledTimes(1);
      expect(infoLoggerSpy).toHaveBeenCalledWith(
        `Assigning users for program items starting at ${dueStartTime()}`,
      );
      expect(infoLoggerSpy).toHaveBeenCalledWith(
        "***** Automatic attendee assignment completed",
      );
    });

    test("should keep its lock fresh while retrying a failed run past the stale timeout", async () => {
      let lockHeldOnRetry: boolean | undefined;
      vi.mocked(runAssignment)
        .mockResolvedValueOnce(databaseUnavailable)
        .mockImplementationOnce(async (params) => {
          lockHeldOnRetry = unsafelyUnwrap(await isAssignmentInProgress());
          return await actualRunAssignment(params);
        });
      // The one delay outlasts the lock taken before the first attempt
      vi.mocked(sleep).mockImplementationOnce((ms: number) => {
        vi.setSystemTime(
          addMinutes(
            addMilliseconds(new Date(), ms),
            ASSIGNMENT_LOCK_STALE_TIMEOUT_MINUTES,
          ),
        );
        return Promise.resolve();
      });

      await autoAssignAttendees();

      expect(lockHeldOnRetry).toEqual(true);
      expect(infoLoggerSpy).toHaveBeenCalledWith(
        "***** Automatic attendee assignment completed",
      );
    });

    test("should take back a lock its own attempt took when the reply was lost", async () => {
      vi.mocked(acquireAssignmentLock).mockImplementationOnce(
        async (lockToken) => {
          await actualAcquireAssignmentLock(lockToken);
          return databaseUnavailable;
        },
      );

      await autoAssignAttendees();

      expect(sleep).toHaveBeenCalledTimes(1);
      expect(errorLoggerSpy).not.toHaveBeenCalledWith(
        new Error("Auto assignment already running, stop"),
      );
      expect(infoLoggerSpy).toHaveBeenCalledWith(
        "***** Automatic attendee assignment completed",
      );
    });

    test("should release a lock its lost-reply attempt took when it gives up starting", async () => {
      vi.mocked(acquireAssignmentLock).mockImplementationOnce(
        async (lockToken) => {
          await actualAcquireAssignmentLock(lockToken);
          // Every later attempt fails before it reaches the lock
          vi.mocked(getLatestServerStartTime).mockResolvedValue(
            databaseUnavailable,
          );
          return databaseUnavailable;
        },
      );

      await autoAssignAttendees();

      expect(errorLoggerSpy).toHaveBeenCalledWith(
        new Error(
          `***** Auto assignment gave up on start time ${dueStartTime()}. If a lottery was due, run it manually before direct sign-up opens`,
        ),
      );
      expect(unsafelyUnwrap(await isAssignmentInProgress())).toEqual(false);
    });

    test("should not run a retry until its lock is taken again", async () => {
      vi.mocked(runAssignment).mockResolvedValueOnce(databaseUnavailable);
      vi.mocked(acquireAssignmentLock)
        .mockImplementationOnce(actualAcquireAssignmentLock)
        .mockResolvedValueOnce(databaseUnavailable);

      await autoAssignAttendees();

      // The failed refresh costs a wait of its own rather than a run
      expect(sleep).toHaveBeenCalledTimes(2);
      expect(runAssignment).toHaveBeenCalledTimes(2);
      expect(infoLoggerSpy).toHaveBeenCalledWith(
        "***** Automatic attendee assignment completed",
      );
    });

    test("should keep a program update out between retries of a failed run", async () => {
      vi.mocked(runAssignment).mockResolvedValueOnce(databaseUnavailable);
      let updateDuringRetry: PostUpdateProgramItemsResponse | undefined;
      vi.mocked(sleep).mockImplementationOnce(async (ms: number) => {
        updateDuringRetry = await updateProgramItems();
        vi.setSystemTime(addMilliseconds(new Date(), ms));
      });

      await autoAssignAttendees();

      expect(updateDuringRetry).toEqual({
        message: "Lottery in progress, program items not updated",
        status: "error",
        errorId: "assignmentInProgress",
      });
      expect(infoLoggerSpy).toHaveBeenCalledWith(
        "***** Automatic attendee assignment completed",
      );
    });

    test("should retry when acquiring the assignment lock fails", async () => {
      vi.mocked(acquireAssignmentLock).mockResolvedValueOnce(
        databaseUnavailable,
      );

      await autoAssignAttendees();

      expect(sleep).toHaveBeenCalledTimes(1);
      expect(infoLoggerSpy).toHaveBeenCalledWith(
        "***** Automatic attendee assignment completed",
      );
    });

    test("should retry a run that failed and lottery the start time the tick was due", async () => {
      vi.mocked(runAssignment).mockResolvedValueOnce(databaseUnavailable);

      await autoAssignAttendees();

      expect(sleep).toHaveBeenCalledTimes(1);
      expect(infoLoggerSpy).toHaveBeenCalledWith(
        `Assigning users for program items starting at ${dueStartTime()}`,
      );
      expect(infoLoggerSpy).toHaveBeenCalledWith(
        "***** Automatic attendee assignment completed",
      );
    });

    test("should give up before direct sign-up opens and say which start time was skipped", async () => {
      vi.mocked(getLatestServerStartTime).mockResolvedValue(
        databaseUnavailable,
      );

      await autoAssignAttendees();

      // With no program update scheduled, retries run until five minutes of the phase gap are
      // left: 5, 15 and 30 seconds, then once a minute
      expect(sleep).toHaveBeenCalledTimes(12);
      expect(errorLoggerSpy).toHaveBeenCalledWith(
        new Error(
          `***** Auto assignment gave up on start time ${dueStartTime()}. If a lottery was due, run it manually before direct sign-up opens`,
        ),
      );
      expect(infoLoggerSpy).not.toHaveBeenCalledWith(
        "***** Automatic attendee assignment completed",
      );
    });

    test("should stop retrying once a newer server instance has started", async () => {
      vi.mocked(getLatestServerStartTime).mockResolvedValueOnce(
        databaseUnavailable,
      );
      const newerTime = addSeconds(new Date(cronTestTime), 1).toISOString();
      await saveSettings({ latestServerStartTime: newerTime });

      await autoAssignAttendees();

      expect(sleep).toHaveBeenCalledTimes(1);
      expect(errorLoggerSpy).toHaveBeenCalledWith(
        new Error(
          "Cronjobs: Newer server instance running, stopping cronjobs on this instance",
        ),
      );
      expect(infoLoggerSpy).not.toHaveBeenCalledWith(
        "***** Automatic attendee assignment completed",
      );
    });
  });

  test("should reclaim a stale in-progress lock left by a crashed run", async () => {
    // A previous run acquired the lock but never released it (the process crashed). The lock is
    // older than the stale timeout, so the next run can reclaim it.
    vi.setSystemTime(
      subMinutes(
        new Date(cronTestTime),
        ASSIGNMENT_LOCK_STALE_TIMEOUT_MINUTES + 1,
      ),
    );
    await acquireAssignmentLock();
    vi.setSystemTime(cronTestTime);

    await autoAssignAttendees();

    expect(infoLoggerSpy).toHaveBeenCalledWith(
      "Auto assignment not running, continue",
    );
    expect(infoLoggerSpy).toHaveBeenCalledWith(
      "***** Automatic attendee assignment completed",
    );
  });

  test("if cronjob is run twice, should run assignment only once", async () => {
    // The delay would move the frozen clock past the time the last run is checked against
    serverConfig.override({ autoAssignDelay: 0 });
    const oldTime = subSeconds(
      new Date(cronTestTime),
      previousJobFinished,
    ).toISOString();
    await saveSettings({ assignmentLastRun: oldTime });

    const lockHeldDuringRun = await runTwoTicksTogether();

    expect(runAssignment).toHaveBeenCalledTimes(1);
    expect(lockHeldDuringRun).toBe(true);
    expect(infoLoggerSpy).toHaveBeenCalledWith(
      "Auto assignment not running, continue",
    );
    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error("Auto assignment already running, stop"),
    );
    expect(infoLoggerSpy).toHaveBeenCalledWith(
      "***** Automatic attendee assignment completed",
    );

    const settings = unsafelyUnwrap(await findOrCreateSettings());
    expect(settings.assignmentLastRun).toEqual(cronTestTime);
  });

  test("should not run assignment if newer server instance is started", async () => {
    const newerTime = addSeconds(new Date(cronTestTime), 1).toISOString();
    await saveSettings({ latestServerStartTime: newerTime });

    await autoAssignAttendees();

    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error(
        "Cronjobs: Newer server instance running, stopping cronjobs on this instance",
      ),
    );
    expect(infoLoggerSpy).not.toHaveBeenCalledWith(
      "***** Automatic attendee assignment completed",
    );

    const settings = unsafelyUnwrap(await findOrCreateSettings());
    expect(settings.latestServerStartTime).toEqual(newerTime);
  });

  test("should not run assignment and log error if stored server start time is older than this instance", async () => {
    const olderTime = subSeconds(new Date(cronTestTime), 1).toISOString();
    await saveSettings({ latestServerStartTime: olderTime });

    await autoAssignAttendees();

    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error(
        `Cronjobs: Stored server start time ${olderTime} is older than this instance's start time ${cronTestTime}`,
      ),
    );
    expect(infoLoggerSpy).not.toHaveBeenCalledWith(
      "***** Automatic attendee assignment completed",
    );
  });
});

// Last in the file: a registered cronjob stays in the module's registry once stopped, and a
// registry holding only stopped ones makes a tick give up at its first retry
describe("Assignment cronjob with the cronjobs registered", () => {
  // Far-future schedule so the jobs never fire during the test
  const nextNewYear = "0 0 1 1 *";

  test("should give up an assignment retry when the next program update is due", async () => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...eventConfig.get(),
      phaseGap: 15,
    });
    vi.spyOn(serverConfig, "get").mockReturnValue({
      ...serverConfig.get(),
      useTestTime: false,
      autoAssignDelay: 0,
      autoUpdateProgramEnabled: true,
      autoAssignAttendeesEnabled: false,
      // Five minutes after the tick
      programUpdateInterval: "5 * * * *",
    });
    await startCronJobs();
    advanceClockOnSleep();
    vi.mocked(getLatestServerStartTime).mockResolvedValue(databaseUnavailable);

    await autoAssignAttendees();
    stopCronJobs();

    // 5, 15 and 30 seconds, then once a minute until a minute before the update at five past
    expect(sleep).toHaveBeenCalledTimes(6);
    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error(
        `***** Auto assignment gave up on start time ${addMinutes(new Date(cronTestTime), eventConfig.get().directSignupPhaseStart).toISOString()}. If a lottery was due, run it manually before direct sign-up opens`,
      ),
    );
  });

  test("should give up its start time when cronjobs stop during an attempt, and release its lock", async () => {
    vi.spyOn(serverConfig, "get").mockReturnValue({
      ...serverConfig.get(),
      autoUpdateProgramEnabled: false,
      autoAssignAttendeesEnabled: true,
      autoAssignInterval: nextNewYear,
    });
    await startCronJobs();
    vi.mocked(runAssignment).mockImplementationOnce(() => {
      stopCronJobs();
      return Promise.resolve(databaseUnavailable);
    });

    await autoAssignAttendees();

    expect(sleep).not.toHaveBeenCalled();
    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error(
        `***** Auto assignment abandoned start time ${addMinutes(new Date(cronTestTime), eventConfig.get().directSignupPhaseStart).toISOString()} as cronjobs stopped. If a lottery was due, run it manually before direct sign-up opens`,
      ),
    );
    expect(unsafelyUnwrap(await isAssignmentInProgress())).toEqual(false);
  });

  test("should let a shutdown wait for a lottery tick in flight", async () => {
    vi.spyOn(serverConfig, "get").mockReturnValue({
      ...serverConfig.get(),
      autoUpdateProgramEnabled: false,
      autoAssignAttendeesEnabled: true,
      autoAssignInterval: nextNewYear,
    });
    await startCronJobs();
    const { promise: runFinished, resolve: finishRun } =
      Promise.withResolvers<typeof databaseUnavailable>();
    vi.mocked(runAssignment).mockReturnValueOnce(runFinished);
    // The shutdown's time limit, which this tick finishes well within
    vi.mocked(sleep).mockReturnValueOnce(
      Promise.withResolvers<undefined>().promise,
    );

    const tick = autoAssignAttendees();
    // Wait for the run attempt to start before the shutdown lands
    await vi.waitUntil(() => {
      return vi.mocked(runAssignment).mock.calls.length > 0;
    });
    stopCronJobs();
    let shutdownWaited = false;
    const waitForShutdown = async (): Promise<void> => {
      await waitForAssignmentTick();
      shutdownWaited = true;
    };
    const shutdown = waitForShutdown();
    await new Promise(setImmediate);
    expect(shutdownWaited).toEqual(false);

    finishRun(databaseUnavailable);
    await shutdown;
    await tick;

    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error(
        `***** Auto assignment abandoned start time ${addMinutes(new Date(cronTestTime), eventConfig.get().directSignupPhaseStart).toISOString()} as cronjobs stopped. If a lottery was due, run it manually before direct sign-up opens`,
      ),
    );
    expect(unsafelyUnwrap(await isAssignmentInProgress())).toEqual(false);
  });

  test("should stop waiting for a stuck lottery tick once the time limit passes", async () => {
    vi.spyOn(serverConfig, "get").mockReturnValue({
      ...serverConfig.get(),
      autoUpdateProgramEnabled: false,
      autoAssignAttendeesEnabled: true,
      autoAssignInterval: nextNewYear,
    });
    await startCronJobs();
    const { promise: runFinished, resolve: finishRun } =
      Promise.withResolvers<typeof databaseUnavailable>();
    vi.mocked(runAssignment).mockReturnValueOnce(runFinished);
    const tick = autoAssignAttendees();
    await vi.waitUntil(() => {
      return vi.mocked(runAssignment).mock.calls.length > 0;
    });

    // The time limit's sleep ends at once, as the mocked sleep does
    await waitForAssignmentTick();

    expect(sleep).toHaveBeenCalledWith(15 * 1000, expect.any(AbortSignal));
    stopCronJobs();
    finishRun(databaseUnavailable);
    await tick;
  });

  test("should not retry a run that throws, and say which start time to run by hand", async () => {
    const runError = new Error("Thrown by the run");
    vi.mocked(runAssignment).mockRejectedValueOnce(runError);

    await autoAssignAttendees();

    expect(sleep).not.toHaveBeenCalled();
    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error(
        `***** Auto assignment for start time ${addMinutes(new Date(cronTestTime), eventConfig.get().directSignupPhaseStart).toISOString()} threw. If a lottery was due, run it manually before direct sign-up opens`,
        { cause: runError },
      ),
    );
    expect(unsafelyUnwrap(await isAssignmentInProgress())).toEqual(false);
  });

  test("should let a shutdown carry on when the lottery tick it waits for throws", async () => {
    const tickError = new Error("Thrown by the release");
    vi.mocked(releaseAssignmentLock).mockRejectedValueOnce(tickError);
    // Only the tick settling can end the wait, not its time limit
    vi.mocked(sleep).mockReturnValueOnce(
      Promise.withResolvers<undefined>().promise,
    );

    const tick = autoAssignAttendees();

    await expect(waitForAssignmentTick()).resolves.toBeUndefined();
    await expect(tick).rejects.toThrow(tickError);
  });

  test("should abandon an assignment retry when cronjobs are stopped during its delay", async () => {
    vi.spyOn(serverConfig, "get").mockReturnValue({
      ...serverConfig.get(),
      autoUpdateProgramEnabled: false,
      autoAssignAttendeesEnabled: true,
      autoAssignInterval: nextNewYear,
    });
    await startCronJobs();
    vi.mocked(getLatestServerStartTime).mockResolvedValueOnce(
      databaseUnavailable,
    );
    vi.mocked(sleep).mockImplementation(() => {
      stopCronJobs();
      return Promise.resolve();
    });

    await autoAssignAttendees();

    expect(sleep).toHaveBeenCalledTimes(1);
    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error(
        `***** Auto assignment abandoned start time ${addMinutes(new Date(cronTestTime), eventConfig.get().directSignupPhaseStart).toISOString()} as cronjobs stopped. If a lottery was due, run it manually before direct sign-up opens`,
      ),
    );
    expect(infoLoggerSpy).not.toHaveBeenCalledWith(
      "***** Automatic attendee assignment completed",
    );
  });
});
