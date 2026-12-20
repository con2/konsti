import {
  PadgError,
  PadgInput,
  PadgRandomAssignResult,
} from "server/types/assignmentTypes";

export declare const eventAssignment: (
  input: PadgInput,
) => PadgRandomAssignResult[] | PadgError;
