import { clone, groupBy, shuffle } from "remeda";
import { AssignmentError } from "shared/types/api/errors";
import { ProgramItem } from "shared/types/models/programItem";
import { User } from "shared/types/models/user";
import {
  Result,
  makeErrorResult,
  makeSuccessResult,
} from "shared/utils/result";
import { serverConfig } from "server/config/serverConfig";
import { eventAssignment } from "server/features/assignment/algorithms/eventassigner-js/eventAssignment";
import { calculateHappiness } from "server/features/assignment/padg/utils/calculateHappiness";
import { formatResults } from "server/features/assignment/utils/formatResults";
import { getEvents } from "server/features/assignment/utils/getEvents";
import { getGroups } from "server/features/assignment/utils/getGroups";
import { getList } from "server/features/assignment/utils/getList";
import { DirectSignupsForProgramItem } from "server/features/direct-signup/directSignupTypes";
import {
  ListItem,
  PadgError,
  PadgInput,
  PadgRandomAssignResult,
  PadgUpdateLInput,
} from "server/types/assignmentTypes";
import { AssignmentAlgorithmResult } from "server/types/resultTypes";
import { logger } from "server/utils/logger";

export const sortList = (list: ListItem[], i: number): ListItem[] => {
  switch (i) {
    case 0:
      // Sort by gain, randomize between same gain values
      return Object.values(groupBy(list, (item) => item.gain)) // Group by gain
        .map((group) => shuffle(group)) // Shuffle each group
        .toSorted((a, b) => a[0].gain - b[0].gain) // Sort groups by gain, ascending
        .flat();
    case 1:
      // Sort by group size, randomize between groups of same size
      return Object.values(groupBy(list, (item) => item.size)) // Group by size
        .map((group) => shuffle(group)) // Shuffle each group
        .toSorted((a, b) => a[0].size - b[0].size) // Sort groups by size, ascending
        .flat();
    default:
      return list.toSorted((_a, _b) => 0.5 - Math.random());
  }
};

const updateL = (input: PadgUpdateLInput): readonly ListItem[] => input.list;

export const runPadgAssignment = (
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

  logger.debug("PADG assignment: start");
  const { padgAssignmentRounds } = serverConfig.get();

  let finalHappiness = 0;
  let finalAssignResults: PadgRandomAssignResult[] = [];
  let anyRoundSucceeded = false;

  for (let i = 0; i < padgAssignmentRounds; i++) {
    logger.debug(`PADG algorithm round ${i + 1}`);

    // Bug in eventassigner-js: mutates input array
    const eventsCopy = clone(events);

    const input: PadgInput = {
      groups,
      events: eventsCopy,
      list: sortList(list, i),
      updateL,
    };

    let assignResults: PadgRandomAssignResult[] | PadgError | 0 | undefined;

    try {
      logger.debug("Run PADG algorithm: start");
      assignResults = eventAssignment(input);
      logger.debug("Run PADG algorithm: finished");
    } catch (error) {
      logger.error(
        new Error(
          `Padg assignment round failed: ${String(error)}. Input: ${JSON.stringify(input)}`,
        ),
      );
    }

    // Skip error results
    if (!Array.isArray(assignResults)) {
      continue;
    }
    anyRoundSucceeded = true;

    const happiness = calculateHappiness(assignResults, groups);

    if (happiness > finalHappiness) {
      finalHappiness = happiness;
      finalAssignResults = assignResults;
    }
  }

  logger.debug(`Padg assignment completed with happiness ${finalHappiness}%`);

  logger.debug("PADG assignment: completed");

  // Every round failed (eventassigner threw or returned a non-array each time)
  if (!anyRoundSucceeded) {
    logger.error(
      new Error(
        `Padg assignment for start time ${assignmentTime} failed with input: groups: ${JSON.stringify(
          groups,
        )}, events: ${JSON.stringify(events)}, list: ${JSON.stringify(
          list,
        )}, updateL: ${JSON.stringify(updateL)}`,
      ),
    );
    return makeErrorResult(AssignmentError.UNKNOWN_ERROR);
  }

  const results = formatResults(finalAssignResults, attendeeGroups);
  const message = "Padg assignment completed";

  return makeSuccessResult({ results, message });
};
