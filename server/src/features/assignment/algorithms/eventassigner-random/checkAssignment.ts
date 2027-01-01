import { AssignmentElement } from "./typings/assignment";
import { CheckResult } from "./typings/checkResult";
import { Event } from "./typings/event";
import { AssignedGroup, Group } from "./typings/group";

export function checkAssignment(
  assignment: AssignmentElement[],
  events: Event[],
  groups: Group[],
): CheckResult {
  // checks if the assignment is a valid one
  const result: CheckResult = {
    value: 1,
    msg: "",
  };

  for (const e of events) {
    let groupsAttending: AssignedGroup[] = assignment.filter(
      (a) => a.assignment === e.id,
    );
    if (groupsAttending.length > 0) {
      groupsAttending = groupsAttending.map((gr) => {
        const groupdata = groups.find((g) => g.id === gr.id);
        if (groupdata === undefined) {
          result.msg = "group with assignment not found in groups array";
          return { id: 0, assignment: 0, size: 0 };
        }
        return { id: gr.id, assignment: gr.assignment, size: groupdata.size };
      });

      const numPlayers = groupsAttending.reduce((total, gr) => {
        if (gr.size !== undefined) {
          return total + gr.size;
        }
        return total;
      }, 0);
      // check that each event's player count is between min and max
      if (numPlayers < e.min) {
        result.value = 0;
        result.msg = result.msg.concat(
          `Event in index ${e.id} has lower than minimum number of players;`,
        );
      }
      if (numPlayers > e.max) {
        result.value = 0;
        result.msg = result.msg.concat(
          `Event in index ${e.id} has more than maximum number of players;`,
        );
      }
    }
  }
  if (result.value === 0) {
    return result;
  }

  return result;
}
