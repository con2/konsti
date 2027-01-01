import { ProgramItem } from "shared/types/models/programItem";
import { User } from "shared/types/models/user";
import { logger } from "server/utils/logger";

export const getGroupCreators = (
  users: readonly User[],
  startingProgramItems: readonly ProgramItem[],
): User[] => {
  logger.debug("Get group creators");

  // Get users who have lottery sign-ups for starting program items
  const selectedAttendees: User[] = [];

  for (const user of users) {
    // Only individuals and group creators carry lottery sign-ups into the assignment.
    // A non-creator member's sign-ups must not turn them into a group creator, which
    // would duplicate the group when its members are expanded.
    if (user.groupCode !== "0" && !user.isGroupCreator) {
      continue;
    }

    const hasStartingLotterySignup = user.lotterySignups.some((lotterySignup) =>
      startingProgramItems.some(
        (startingProgramItem) =>
          startingProgramItem.programItemId === lotterySignup.programItemId,
      ),
    );
    if (hasStartingLotterySignup) {
      selectedAttendees.push(user);
    }
  }

  logger.debug(
    `Found ${selectedAttendees.length} group creators for this start time`,
  );

  return selectedAttendees;
};
