import { MongoDbError } from "shared/types/api/errors";
import { updateProgramItems } from "server/features/program-item/programItemService";
import { setProgramUpdateLastRun } from "server/features/settings/settingsRepository";
import { getServerInstanceStatus } from "server/utils/cronInstance";
import { logger } from "server/utils/logger";

export const PROGRAM_UPDATE_JOB_NAME = "autoUpdateProgramItems";

export const autoUpdateProgramItems = async (): Promise<void> => {
  logger.info("----> Auto update program items");

  if ((await getServerInstanceStatus()) !== "latest") {
    return;
  }

  logger.info("Check if auto update already running...");
  const programUpdateLastRunResult = await setProgramUpdateLastRun(
    new Date().toISOString(),
  );
  if (!programUpdateLastRunResult.ok) {
    if (programUpdateLastRunResult.error === MongoDbError.SETTINGS_NOT_FOUND) {
      logger.error(new Error("Program auto update already running, stop"));
      return;
    }
    logger.error(
      new Error(
        `***** Program items auto update failed trying to set last run time: ${programUpdateLastRunResult.error}`,
      ),
    );
    return;
  }

  logger.info("Auto update not running, continue");

  const updateProgramItemsResult = await updateProgramItems();
  if (updateProgramItemsResult.status === "error") {
    logger.error(
      new Error(
        `***** Program items auto update failed: ${updateProgramItemsResult.message}`,
      ),
    );
    return;
  }

  logger.info("***** Program items auto update completed");
};
