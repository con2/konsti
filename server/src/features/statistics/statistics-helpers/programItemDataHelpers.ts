import { countBy } from "remeda";
import { ProgramItem, ProgramType } from "shared/types/models/programItem";
import { User } from "shared/types/models/user";
import { getDateAndTime } from "shared/utils/timeFormatter";
import { toPercent } from "server/features/statistics/statsUtil";
import { formatJson } from "server/utils/formatJson";
import { logger } from "server/utils/logger";
import { getMaximumNumberOfAttendeesByTime } from "./resultDataHelpers";

export const getProgramItemsByStartTime = (
  programItems: readonly ProgramItem[],
): Record<string, number> => {
  const programItemsByTime = countBy(
    programItems,
    (programItem) => programItem.startTime,
  );

  logger.info(
    `Number of program items for each start time:\n${formatJson(programItemsByTime)}`,
  );
  return programItemsByTime;
};

const getSignupsByStartTime = (
  users: readonly User[],
): Record<string, number> => {
  const userSignupCountsByTime: Record<string, number> = {};

  logger.warn(
    "Warning: Inaccurate because forming groups deletes lotterySignups",
  );

  for (const user of users) {
    // Group members' lotterySignups are deleted on join, so only the creator's
    // sign-ups represent the whole group; count the group size for creators
    const groupSize = user.isGroupCreator
      ? users.filter((groupUser) => groupUser.groupCode === user.groupCode)
          .length
      : 1;

    const lotterySignups = user.lotterySignups.reduce<Record<string, number>>(
      (acc, lotterySignup) => {
        acc[lotterySignup.signedToStartTime] =
          (acc[lotterySignup.signedToStartTime] ?? 0) + 1;
        return acc;
      },
      {},
    );

    for (const startTime in lotterySignups) {
      userSignupCountsByTime[startTime] =
        (userSignupCountsByTime[startTime] ?? 0) + groupSize;
    }
  }

  // logger.info(`Total number of sign-ups by time: \n`, userSignupCountsByTime)
  return userSignupCountsByTime;
};

export const getDemandByTime = (
  programItems: readonly ProgramItem[],
  users: readonly User[],
): void => {
  logger.info(">>> Demand by time");
  const signupsByTime = getSignupsByStartTime(users);
  const maximumNumberOfAttendeesByTime =
    getMaximumNumberOfAttendeesByTime(programItems);

  for (const [startTime, maxAttendees] of Object.entries(
    maximumNumberOfAttendeesByTime,
  )) {
    const signups = signupsByTime[startTime] ?? 0;
    logger.info(
      `Demand for ${getDateAndTime(startTime)}: ${signups}/${maxAttendees} (${toPercent(
        signups / maxAttendees,
      )}%)`,
    );
  }
};

interface SignupTally {
  programItemId: string;
  title: string;
  programType: ProgramType;
  gameSystem: string;
  startTime: string;
  maxAttendance: number;
  total: number;
  byPriority: { 1: number; 2: number; 3: number; [priority: number]: number };
}

// Aggregate lottery sign-ups and return top program items
const getTopProgramItems = (
  users: readonly User[],
  programItems: readonly ProgramItem[],
  limit?: number,
): SignupTally[] => {
  const programItemById = new Map(
    programItems.map((pi) => [pi.programItemId, pi]),
  );
  const tally = new Map<string, SignupTally>();

  for (const user of users) {
    for (const lotterySignup of user.lotterySignups) {
      const programItemId = lotterySignup.programItemId;
      let entry = tally.get(programItemId);
      if (!entry) {
        const programItem = programItemById.get(programItemId);
        if (!programItem) {
          continue;
        }
        entry = {
          programItemId,
          title: programItem.title,
          programType: programItem.programType,
          gameSystem: programItem.gameSystem,
          startTime: programItem.startTime,
          maxAttendance: programItem.maxAttendance,
          total: 0,
          byPriority: { 1: 0, 2: 0, 3: 0 },
        };
        tally.set(programItemId, entry);
      }
      entry.total += 1;
      const p = lotterySignup.priority;
      entry.byPriority[p] = (entry.byPriority[p] ?? 0) + 1;
    }
  }

  const results = [...tally.values()].toSorted((a, b) => {
    if (b.total !== a.total) return b.total - a.total; // primary: total
    if (b.byPriority[1] !== a.byPriority[1])
      return b.byPriority[1] - a.byPriority[1]; // tie: more priority1
    if (b.byPriority[2] !== a.byPriority[2])
      return b.byPriority[2] - a.byPriority[2]; // then priority2
    return a.programItemId.localeCompare(b.programItemId); // stable final tie-break
  });

  return limit ? results.slice(0, limit) : results;
};

export const getDemandByProgramItem = (
  programItems: readonly ProgramItem[],
  users: readonly User[],
): void => {
  logger.info(">>> Demand by program items");

  const top = getTopProgramItems(users, programItems, 20);

  const output = top.map((t) => ({
    // id: t.programItemId,
    title: t.title,
    total: t.total,
    programType: t.programType,
    gameSystem: t.gameSystem,
    startTime: getDateAndTime(t.startTime),
    maxAttendance: t.maxAttendance,
    percentAttended: `${((t.maxAttendance / t.total) * 100).toFixed(2)}%`,
    priority1: t.byPriority[1],
    priority2: t.byPriority[2],
    priority3: t.byPriority[3],
  }));

  logger.info(formatJson(output));
};
