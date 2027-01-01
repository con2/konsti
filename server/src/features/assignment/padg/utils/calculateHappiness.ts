import { getById } from "server/features/assignment/algorithms/getById";
import { Group, PadgRandomAssignResult } from "server/types/assignmentTypes";

export const calculateHappiness = (
  assignResults: PadgRandomAssignResult[],
  groups: Group[],
): number => {
  let happiness = 0;

  for (const assignResult of assignResults) {
    let index = getById(groups, assignResult.id).pref.indexOf(
      assignResult.assignment,
    );
    index = index + 1;
    if (index > 0) {
      happiness = happiness + 1 / index;
    }
  }

  return Math.round(((happiness / groups.length) * 10000) / 100);
};
