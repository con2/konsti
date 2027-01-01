import { ProgramItem } from "shared/types/models/programItem";
import { DirectSignupsForProgramItem } from "server/features/direct-signup/directSignupTypes";
import {
  printDirectSignupFillTimes,
  printProgramItemSignups,
} from "server/features/statistics/statistics-helpers/directSignupDataHelpers";
import { readJson } from "server/features/statistics/statsUtil";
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

  const directSignups = readJson<DirectSignupsForProgramItem>(
    event,
    year,
    "direct-signups",
  );

  const programItems = readJson<ProgramItem>(event, year, "program-items");

  printDirectSignupFillTimes(directSignups, programItems);

  printProgramItemSignups(directSignups, programItems);
};
