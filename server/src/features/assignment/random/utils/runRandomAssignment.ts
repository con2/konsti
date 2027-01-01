import { AssignmentError } from "shared/types/api/errors";
import { ProgramItem } from "shared/types/models/programItem";
import { User } from "shared/types/models/user";
import {
  Result,
  makeErrorResult,
  makeSuccessResult,
} from "shared/utils/result";
import { serverConfig } from "server/config/serverConfig";
import { eventAssignment } from "server/features/assignment/algorithms/eventassigner-random/eventAssignment";
import { AssignmentElement } from "server/features/assignment/algorithms/eventassigner-random/typings/assignment";
import { CheckResult } from "server/features/assignment/algorithms/eventassigner-random/typings/checkResult";
import { calculateHappiness } from "server/features/assignment/padg/utils/calculateHappiness";
import { formatResults } from "server/features/assignment/utils/formatResults";
import { getEvents } from "server/features/assignment/utils/getEvents";
import { getGroups } from "server/features/assignment/utils/getGroups";
import { getList } from "server/features/assignment/utils/getList";
import { DirectSignupsForProgramItem } from "server/features/direct-signup/directSignupTypes";
import {
  ListItem,
  RandomAssignUpdateLInput,
} from "server/types/assignmentTypes";
import { AssignmentAlgorithmResult } from "server/types/resultTypes";
import { logger } from "server/utils/logger";

const updateL = (input: RandomAssignUpdateLInput): ListItem[] => input.L;

export const runRandomAssignment = (
  lotterySignupProgramItems: readonly ProgramItem[],
  attendeeGroups: readonly User[][],
  assignmentTime: string,
  lotteryParticipantDirectSignups: readonly DirectSignupsForProgramItem[],
  allProgramItems: readonly ProgramItem[],
): Result<AssignmentAlgorithmResult, AssignmentError> => {
  const groups = getGroups(
    attendeeGroups,
    assignmentTime,
    lotterySignupProgramItems,
  );
  const events = getEvents(
    lotterySignupProgramItems,
    lotteryParticipantDirectSignups,
  );
  const list = getList({
    attendeeGroups,
    assignmentTime,
    lotteryParticipantDirectSignups,
    lotterySignupProgramItems,
    allProgramItems,
  });

  const { randomAssignmentRounds } = serverConfig.get();
  const input = {
    groups,
    events,
    L: list,
    updateL,
    assignmentRounds: randomAssignmentRounds,
  };

  let assignResults: AssignmentElement[] | CheckResult | undefined;
  try {
    logger.debug("Run random algorithm: start");
    assignResults = eventAssignment(input);
    logger.debug("Run random algorithm: finished");
  } catch (error) {
    logger.error(
      new Error(
        `Random assignment failed: ${String(error)}. Assignment time: ${assignmentTime}, Input: ${JSON.stringify(input)}`,
      ),
    );
    return makeErrorResult(AssignmentError.UNKNOWN_ERROR);
  }

  // CheckResult = invalid result
  if (isCheckResult(assignResults)) {
    logger.error(
      new Error(
        `Random assignment failed: ${
          assignResults.msg
        }. Input: ${JSON.stringify(input)}`,
      ),
    );
    return makeErrorResult(AssignmentError.UNKNOWN_ERROR);
  }

  const results = formatResults(assignResults, attendeeGroups);
  const happiness = calculateHappiness(assignResults, groups);
  const message = `Random assignment completed with happiness ${happiness}%`;
  logger.debug(message);

  return makeSuccessResult({ results, message });
};

const isCheckResult = (
  assignResults: AssignmentElement[] | CheckResult,
): assignResults is CheckResult => {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  return (assignResults as CheckResult).value !== undefined;
};
