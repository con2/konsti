import { ProgramItem } from "shared/types/models/programItem";
import { User } from "shared/types/models/user";
import { readJson } from "server/features/statistics/statsUtil";
import {
  getDemandByProgramItem,
  getDemandByTime,
  getProgramItemsByStartTime,
} from "./programItemDataHelpers";

export const getProgramItemStats = (event: string, year: string): void => {
  const programItems = readJson<ProgramItem>(event, year, "program-items");

  const users = readJson<User>(event, year, "users");

  getProgramItemsByStartTime(programItems);
  getDemandByTime(programItems, users);
  getDemandByProgramItem(programItems, users);
};
