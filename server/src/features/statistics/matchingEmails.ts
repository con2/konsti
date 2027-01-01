import { sortBy } from "remeda";
import { User } from "shared/types/models/user";
import { readJson } from "server/features/statistics/statsUtil";
import { formatJson } from "server/utils/formatJson";
import { logger } from "server/utils/logger";

export const getMatchingEmails = (event: string, year: string): void => {
  const users = readJson<User>(event, year, "users");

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
