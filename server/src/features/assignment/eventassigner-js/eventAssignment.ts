import {
  PadgError,
  PadgInput,
  PadgRandomAssignResult,
} from "server/types/assignmentTypes";
import { checkAssignment } from "./checkAssignment";
import { checkInput } from "./checkInput";
import { padgOpt } from "./padg";

function eventAssignment(
  input: PadgInput,
): PadgRandomAssignResult[] | PadgError | 0 {
  // check input

  const inputCheck = checkInput(input);

  if (inputCheck === 0) {
    return 0;
  }

  const assignment = padgOpt(input);
  // console.log(assignment)
  const assignmentCheck = checkAssignment(
    assignment,
    input.events,
    input.groups,
  );

  if (assignmentCheck.result === 1) {
    return assignment;
  }
  return assignmentCheck as PadgError;
}

export { eventAssignment };
