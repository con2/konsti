import fs from "node:fs";
import { ProgramItem } from "shared/types/models/programItem";
import { serverConfig } from "server/config/serverConfig";
import { ResultsCollectionEntry } from "server/types/resultTypes";
import { logger } from "server/utils/logger";
import {
  getDemandByTime,
  getMaximumNumberOfAttendeesByTime,
  getSignupsByTime,
} from "./resultDataHelpers";

export const getResultsStats = (event: string, year: number): void => {
  const results = JSON.parse(
    fs.readFileSync(
      `${serverConfig.get().statsDataDir}/${event}/${year}/results.json`,
      "utf8",
    ),
  ) as ResultsCollectionEntry[];

  logger.info(`Loaded ${results.length} results`);

  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const programItems: ProgramItem[] = JSON.parse(
    fs.readFileSync(
      `${serverConfig.get().statsDataDir}/${event}/${year}/program-items.json`,
      "utf8",
    ),
  );

  logger.info(`Loaded ${programItems.length} program items`);

  const signupsByTime = getSignupsByTime(results);
  const maximumNumberOfAttendeesByTime =
    getMaximumNumberOfAttendeesByTime(programItems);
  getDemandByTime(signupsByTime, maximumNumberOfAttendeesByTime);
};
