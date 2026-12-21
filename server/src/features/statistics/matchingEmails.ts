import fs from "node:fs";
import { sortBy } from "remeda";
import { User } from "shared/types/models/user";
import { serverConfig } from "server/config/serverConfig";
import { formatJson } from "server/utils/formatJson";
import { logger } from "server/utils/logger";

export const getMatchingEmails = (event: string, year: number): void => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const users: User[] = JSON.parse(
    fs.readFileSync(
      `${serverConfig.get().statsDataDir}/${event}/${year}/users.json`,
      "utf8",
    ),
  );

  const usernamesByEmail = new Map<string, string[]>();

  for (const user of users) {
    // Anonymized dumps redact or omit the email field
    if (!user.email || user.email === "<redacted>") {
      continue;
    }
    const email = user.email.trim().toLowerCase();
    usernamesByEmail.set(email, [
      ...(usernamesByEmail.get(email) ?? []),
      user.username,
    ]);
  }

  const matchingEmails = [...usernamesByEmail]
    .filter(([_email, usernames]) => usernames.length > 1)
    .map(([email, usernames]) => ({ email, usernames }));

  const sortedResults = sortBy(matchingEmails, (result) => result.email);

  logger.info(formatJson(sortedResults));
  logger.info(`Found ${sortedResults.length} matching emails`);
};
