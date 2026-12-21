import { Cron } from "croner";
import { serverConfig } from "server/config/serverConfig";
import { autoAssignAttendees } from "server/utils/cronAssignment";
import {
  addCronJob,
  resetCronJobsStopSignal,
  setLatestServerStartTime,
} from "server/utils/cronInstance";
import {
  PROGRAM_UPDATE_JOB_NAME,
  autoUpdateProgramItems,
} from "server/utils/cronProgramUpdate";
import { logger } from "server/utils/logger";

export const startCronJobs = async (): Promise<void> => {
  const {
    autoUpdateProgramEnabled,
    programUpdateInterval,
    autoAssignAttendeesEnabled,
    autoAssignInterval,
  } = serverConfig.get();

  resetCronJobsStopSignal();

  // Save latest server instance start time to limit running cronjobs to latest started instance
  const latestServerStartResult = await setLatestServerStartTime();
  if (!latestServerStartResult.ok) {
    // eslint-disable-next-line no-restricted-syntax -- Server startup
    throw new Error(
      `Error setting latestServerStartTime at server start: ${latestServerStartResult.error}`,
    );
  }

  if (autoUpdateProgramEnabled) {
    logger.info("Start cronjob: program auto update");

    const autoUpdateProgramItemsJob = new Cron(
      programUpdateInterval,
      {
        name: PROGRAM_UPDATE_JOB_NAME,
        protect: protectCallback,
        catch: errorHandler,
      },
      autoUpdateProgramItems,
    );
    addCronJob(autoUpdateProgramItemsJob);
  } else {
    logger.info("Cronjob disabled in config: program auto update");
  }

  if (autoAssignAttendeesEnabled) {
    logger.info("Start cronjob: automatic attendee assignment");

    const autoAssignAttendeesJob = new Cron(
      autoAssignInterval,
      {
        name: "autoAssignAttendees",
        protect: protectCallback,
        catch: errorHandler,
      },
      autoAssignAttendees,
    );
    addCronJob(autoAssignAttendeesJob);
  } else {
    logger.info("Cronjob disabled in config: automatic attendee assignment");
  }
};

const protectCallback = (job: Cron): void => {
  const timeNow = new Date().toISOString();
  // No current run means the blocking call already finished between the block
  // and this log line
  const startTime = job.currentRun()?.toISOString() ?? "unknown";
  logger.error(
    new Error(
      `Cronjob ${job.name} at ${timeNow} was blocked by call started at ${startTime}`,
    ),
  );
};

const errorHandler = (error: unknown, job: Cron): void => {
  logger.error(
    new Error(`Error while running cronJob ${job.name}`, { cause: error }),
  );
};
