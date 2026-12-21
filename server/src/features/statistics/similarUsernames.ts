import fs from "node:fs";
import { closest, distance } from "fastest-levenshtein";
import { sortBy } from "remeda";
import { User } from "shared/types/models/user";
import { serverConfig } from "server/config/serverConfig";
import { formatJson } from "server/utils/formatJson";
import { logger } from "server/utils/logger";

export const getSimilarUsernames = (event: string, year: number): void => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const users: User[] = JSON.parse(
    fs.readFileSync(
      `${serverConfig.get().statsDataDir}/${event}/${year}/users.json`,
      "utf8",
    ),
  );

  const usernames = users.map((user) => user.username.toLowerCase());

  const results = usernames.flatMap((username, index) => {
    const lowercaseUsername = username.toLowerCase();

    const usernamesWithoutCurrent = [
      ...usernames.slice(0, index),
      ...usernames.slice(index + 1),
    ].filter((comparedUsername) => {
      // Don't include usernames where two first letters are same
      return (
        comparedUsername.startsWith(lowercaseUsername.at(0) ?? "") &&
        comparedUsername.at(1) === lowercaseUsername.at(1)
      );
    });

    const closestSimilarUsername = closest(username, usernamesWithoutCurrent);
    if (!closestSimilarUsername) {
      return [];
    }
    const usernameDistance = distance(username, closestSimilarUsername);

    return {
      username,
      closest: closestSimilarUsername,
      distance: usernameDistance,
    };
  });

  const similarUsernames = results.filter((result) => result.distance === 1);

  const filteredResults = [];
  const pairSet = new Set();

  for (const pair of similarUsernames) {
    // Normalize the pair by sorting the usernames alphabetically
    const normalizedPair = [pair.username, pair.closest]
      .toSorted((a, b) => a.localeCompare(b))
      .join(",");

    // If the pair is not in the set, add it to the set and include the item in the filtered results
    if (!pairSet.has(normalizedPair)) {
      pairSet.add(normalizedPair);
      filteredResults.push(pair);
    }
  }

  const sortedResults = sortBy(filteredResults, (result) => result.username);

  logger.info(formatJson(sortedResults));
  logger.info(`Found ${sortedResults.length} similar usernames`);
};
