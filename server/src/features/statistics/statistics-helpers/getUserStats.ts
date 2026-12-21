import fs from "node:fs";
import { User } from "shared/types/models/user";
import { serverConfig } from "server/config/serverConfig";
import { logger } from "server/utils/logger";
import { getUsersWithoutSignups } from "./userDataHelpers";

export const getUserStats = (event: string, year: number): void => {
  const users = JSON.parse(
    fs.readFileSync(
      `${serverConfig.get().statsDataDir}/${event}/${year}/users.json`,
      "utf8",
    ),
  ) as User[];

  logger.info(`Loaded ${users.length} users`);

  getUsersWithoutSignups(users);
};
