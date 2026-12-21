import { KompassiError } from "shared/types/api/errors";
import { getServerEnv } from "server/config/serverEnv";
import { db } from "server/db/mongodb";
import { saveProgramItems } from "server/features/program-item/programItemRepository";
import { getProgramItemsForEvent } from "server/features/program-item/programItemService";
import { addSignupQuestions } from "server/features/program-item/utils/addSignupQuestions";
import { findOrCreateSettings } from "server/features/settings/settingsRepository";
import {
  createAdminUser,
  createHelpUser,
  createTestUsers,
} from "server/test/test-data-generation/generators/createUsers";
import { unsafelyUnwrap } from "server/test/utils/unsafelyUnwrapResult";
import { cleanupDatabase } from "server/utils/cleanupDatabase";
import { logger } from "server/utils/logger";
import { runScript } from "server/utils/runScript";

const ADMIN_PASSWORD = "";
const HELP_PASSWORD = "";
const CREATE_TEST_USERS = false;
const UPDATE_PROGRAM_ITEMS = true;

const initializeDatabase = async (): Promise<void> => {
  if (getServerEnv().NODE_ENV === "production") {
    // eslint-disable-next-line no-restricted-syntax -- Data generation script
    throw new Error("Data creation not allowed in production");
  }

  // Cleaning builds the indexes once the data violating them is gone
  await db.connectToDb(undefined, undefined, { buildIndexes: false });

  logger.info("Clean all data");
  await cleanupDatabase();

  logger.info("Create admin user");
  await createAdminUser(ADMIN_PASSWORD);

  logger.info("Create helper user");
  await createHelpUser(HELP_PASSWORD);

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (CREATE_TEST_USERS) {
    logger.info("Create test users");
    await createTestUsers({ userCount: 5 });
  }

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (UPDATE_PROGRAM_ITEMS) {
    logger.info("Download program items from Kompassi");

    const programItemsResult = await getProgramItemsForEvent();
    if (programItemsResult.ok) {
      unsafelyUnwrap(await saveProgramItems(programItemsResult.value));
    } else if (programItemsResult.error === KompassiError.NO_PROGRAM_ITEMS) {
      // The database is set up before the event's program is published
      logger.warn("No program items in Kompassi yet, skipping program items");
    } else {
      // eslint-disable-next-line no-restricted-syntax -- Data generation script
      throw new Error("Unable to load Kompassi program items");
    }
  }

  // This will create default settings
  unsafelyUnwrap(await findOrCreateSettings());
  unsafelyUnwrap(await addSignupQuestions());
};

await runScript("Script initializeDatabase failed", initializeDatabase);
