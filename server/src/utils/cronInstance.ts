import { Cron } from "croner";
import { isAfter } from "date-fns";
import { MongoDbError } from "shared/types/api/errors";
import { Result, makeSuccessResult } from "shared/utils/result";
import {
  getLatestServerStartTime,
  saveSettings,
} from "server/features/settings/settingsRepository";
import { logger } from "server/utils/logger";

type ServerInstanceStatus = "latest" | "notLatest" | "unavailable";

const cronJobs: Cron[] = [];

// Aborted when the cronjobs stop, which cuts a retry's sleep short
let cronJobsStopSignal = new AbortController();

let instanceStartTime = "";

export const addCronJob = (job: Cron): void => {
  cronJobs.push(job);
};

export const resetCronJobsStopSignal = (): void => {
  cronJobsStopSignal = new AbortController();
};

export const getCronJobsStopSignal = (): AbortSignal => {
  return cronJobsStopSignal.signal;
};

export const stopCronJobs = (): void => {
  for (const job of cronJobs) {
    job.stop();
  }
  cronJobsStopSignal.abort();

  logger.info("CronJobs stopped");
};

export const cronJobsStopped = (): boolean => {
  return cronJobs.length > 0 && cronJobs.every((job) => job.isStopped());
};

export const getNextRun = (jobName: string): Date | null | undefined => {
  return cronJobs
    .findLast((job) => job.name === jobName && !job.isStopped())
    ?.nextRun();
};

export const setLatestServerStartTime = async (): Promise<
  Result<void, MongoDbError>
> => {
  instanceStartTime = new Date().toISOString();

  logger.info(`Set latestServerStartTime ${instanceStartTime}`);
  const settingsResult = await saveSettings({
    latestServerStartTime: instanceStartTime,
  });
  if (!settingsResult.ok) {
    return settingsResult;
  }

  return makeSuccessResult();
};

// A deploy starts a replacement instance which overwrites latestServerStartTime, so the
// superseded instance seeing a newer time is expected: stop its cronjobs and let it wait for
// termination. A missing or older stored time means the settings data was lost or rewound,
// which shouldn't happen and is logged as an error.
export const getServerInstanceStatus =
  async (): Promise<ServerInstanceStatus> => {
    logger.info(
      `Check if latest running server instance with start time ${instanceStartTime}`,
    );
    const dbLatestStartTimeResult = await getLatestServerStartTime();
    if (!dbLatestStartTimeResult.ok) {
      logger.error(
        new Error(
          `Cronjobs: Failed to get latest server start time: ${dbLatestStartTimeResult.error}`,
        ),
      );
      return "unavailable";
    }

    const dbLatestStartTime = dbLatestStartTimeResult.value;
    if (dbLatestStartTime === instanceStartTime) {
      logger.info("Latest server start time found, is latest");
      return "latest";
    }

    if (isAfter(new Date(dbLatestStartTime), new Date(instanceStartTime))) {
      // TODO: Expected during deploys, change to info level once stopping cronjobs is verified to work
      logger.error(
        new Error(
          "Cronjobs: Newer server instance running, stopping cronjobs on this instance",
        ),
      );
      stopCronJobs();
      return "notLatest";
    }

    logger.error(
      new Error(
        `Cronjobs: Stored server start time ${dbLatestStartTime} is older than this instance's start time ${instanceStartTime}`,
      ),
    );
    return "notLatest";
  };
