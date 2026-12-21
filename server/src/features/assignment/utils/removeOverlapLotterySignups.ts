import { addMinutes } from "date-fns";
import { eventConfig } from "shared/config/eventConfig";
import { RemoveLotterySignupsStrategy } from "shared/config/eventConfigTypes";
import { MongoDbError } from "shared/types/api/errors";
import { ProgramItem } from "shared/types/models/programItem";
import { UserAssignmentResult } from "shared/types/models/result";
import { Result, makeSuccessResult } from "shared/utils/result";
import { lotteryRanForProgramItem } from "shared/utils/signupTimes";
import { isBetweenExclusive } from "shared/utils/timeComparison";
import { getStartingProgramItems } from "server/features/assignment/utils/getStartingProgramItems";
import { getUpcomingLotterySignupProgramItemIds } from "server/features/assignment/utils/getUpcomingLotterySignups";
import {
  DeleteLotterySignupsParams,
  delLotterySignups,
} from "server/features/user/lottery-signup/lotterySignupRepository";
import { findUsers } from "server/features/user/userRepository";
import { logger } from "server/utils/logger";

export const removeOverlapLotterySignups = async (
  results: readonly UserAssignmentResult[],
  programItems: readonly ProgramItem[],
  assignmentTime: string,
): Promise<Result<void, MongoDbError>> => {
  logger.debug("Find overlapping lottery signups");
  const usersToUpdate: DeleteLotterySignupsParams[] = [];

  const usersResult = await findUsers();
  if (!usersResult.ok) {
    return usersResult;
  }

  // A sign-up whose lottery has run records that the attendee entered it, so it is kept, and so is
  // one for a program item passed over, which no lottery will take. The marks say which, since a
  // move reopens the sign-up window; this run's own program items are not marked yet.
  const sparedProgramItemIds = new Set(
    [
      ...programItems.filter(
        (programItem) =>
          lotteryRanForProgramItem(programItem) ||
          programItem.passedOverForLottery === true,
      ),
      ...getStartingProgramItems(programItems, assignmentTime),
    ].map((programItem) => programItem.programItemId),
  );

  const strategy = eventConfig.get().removeLotterySignupsStrategy;
  if (strategy !== RemoveLotterySignupsStrategy.NONE) {
    logger.info(
      strategy === RemoveLotterySignupsStrategy.OVERLAP
        ? "Remove overlapping signups"
        : "Remove upcoming signups",
    );
  }

  for (const result of results) {
    const assignmentSignupProgramItem = programItems.find(
      (programItem) =>
        programItem.programItemId === result.assignmentSignup.programItemId,
    );

    if (!assignmentSignupProgramItem) {
      logger.error(
        new Error(
          `removeOverlapLotterySignups: Error finding assignment signup: ${result.assignmentSignup.programItemId}`,
        ),
      );
      continue;
    }

    const signedUser = usersResult.value.find(
      (user) => user.userId === result.userId,
    );
    if (!signedUser) {
      logger.error(
        new Error(
          `removeOverlapLotterySignups: Error finding signed user: ${result.userId}`,
        ),
      );
      continue;
    }

    // Cancel all lottery sign-ups that start during the lottery direct sign-up
    if (strategy === RemoveLotterySignupsStrategy.OVERLAP) {
      const overlappingLotterySignups = signedUser.lotterySignups.filter(
        (lotterySignup) => {
          const foundProgramItem = programItems.find(
            (programItem) =>
              programItem.programItemId === lotterySignup.programItemId,
          );
          if (
            !foundProgramItem ||
            sparedProgramItemIds.has(foundProgramItem.programItemId)
          ) {
            return false;
          }
          const startsDuring = isBetweenExclusive(
            new Date(foundProgramItem.startTime),
            addMinutes(new Date(assignmentSignupProgramItem.startTime), 1),
            new Date(assignmentSignupProgramItem.endTime),
          );
          return startsDuring;
        },
      );

      if (overlappingLotterySignups.length > 0) {
        usersToUpdate.push({
          userId: signedUser.userId,
          lotterySignupProgramItemIds: overlappingLotterySignups.map(
            (signup) => signup.programItemId,
          ),
        });
      }
    }

    // Cancel all upcoming lottery sign-ups
    if (strategy !== RemoveLotterySignupsStrategy.ALL_UPCOMING) {
      continue;
    }

    const upcomingLotterySignupProgramItemIds =
      getUpcomingLotterySignupProgramItemIds(
        signedUser.lotterySignups,
        programItems,
        new Date(assignmentTime),
      ).filter((programItemId) => !sparedProgramItemIds.has(programItemId));

    if (upcomingLotterySignupProgramItemIds.length > 0) {
      usersToUpdate.push({
        userId: signedUser.userId,
        lotterySignupProgramItemIds: upcomingLotterySignupProgramItemIds,
      });
    }
  }

  if (usersToUpdate.length > 0) {
    const delLotterySignupsResult = await delLotterySignups(usersToUpdate);
    if (!delLotterySignupsResult.ok) {
      return delLotterySignupsResult;
    }
  }

  return makeSuccessResult();
};
