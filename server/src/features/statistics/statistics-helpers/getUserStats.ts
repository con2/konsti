import { User } from "shared/types/models/user";
import { readJson } from "server/features/statistics/statsUtil";
import { getUsersWithoutSignups } from "./userDataHelpers";

export const getUserStats = (event: string, year: string): void => {
  const users = readJson<User>(event, year, "users");

  getUsersWithoutSignups(users);
};
