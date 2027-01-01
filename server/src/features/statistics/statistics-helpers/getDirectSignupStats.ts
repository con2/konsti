import fs from "node:fs";
import { ProgramItem } from "shared/types/models/programItem";
import { serverConfig } from "server/config/serverConfig";
import { DirectSignupsForProgramItem } from "server/features/direct-signup/directSignupTypes";
import {
  printDirectSignupFillTimes,
  printProgramItemSignups,
} from "server/features/statistics/statistics-helpers/directSignupDataHelpers";
import { logger } from "server/utils/logger";

export const getDirectSignupStats = (event: string, year: string): void => {
  // Ropecon 2026 was the first event to record the sign-up moment, and the
  // dumps before it carry a backfilled signupTime
  if (Number(year) < 2026) {
    logger.error(
      new Error(
        `${event} ${year} predates recorded sign-up times, so its fill times cannot be computed`,
      ),
    );
    return;
  }

  const directSignups = JSON.parse(
    fs.readFileSync(
      `${serverConfig.get().statsDataDir}/${event}/${year}/direct-signups.json`,
      "utf8",
    ),
  ) as DirectSignupsForProgramItem[];

  const programItems = JSON.parse(
    fs.readFileSync(
      `${serverConfig.get().statsDataDir}/${event}/${year}/program-items.json`,
      "utf8",
    ),
  ) as ProgramItem[];

  logger.info(`Loaded ${directSignups.length} direct signups`);

  printDirectSignupFillTimes(directSignups, programItems);

  printProgramItemSignups(directSignups, programItems);
};
