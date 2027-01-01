import { ProgramItem } from "shared/types/models/programItem";
import { readJson } from "server/features/statistics/statsUtil";
import { ResultsCollectionEntry } from "server/types/resultTypes";
import {
  getDemandByTime,
  getMaximumNumberOfAttendeesByTime,
  getSignupsByTime,
} from "./resultDataHelpers";

export const getResultsStats = (event: string, year: string): void => {
  const results = readJson<ResultsCollectionEntry>(event, year, "results");

  const programItems = readJson<ProgramItem>(event, year, "program-items");

  const signupsByTime = getSignupsByTime(results);
  const maximumNumberOfAttendeesByTime =
    getMaximumNumberOfAttendeesByTime(programItems);
  getDemandByTime(signupsByTime, maximumNumberOfAttendeesByTime);
};
