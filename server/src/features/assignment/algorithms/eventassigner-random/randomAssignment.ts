import { shuffle } from "remeda";
import { getById } from "server/features/assignment/algorithms/getById";
import { AssignmentElement } from "./typings/assignment";
import { Event } from "./typings/event";
import { Group } from "./typings/group";
import { Input } from "./typings/input";

export function randomAssignment(input: Input): AssignmentElement[] {
  const assignment: AssignmentElement[] = input.groups.map((ele) => {
    return { id: ele.id, assignment: -1 };
  });

  const eventsCopy: Event[] = shuffle(input.events);

  let groupsCopy: Group[] = [...input.groups];

  for (const event of eventsCopy) {
    let groupsToThisEvent: Group[] = [];

    for (const group of groupsCopy) {
      if (group.pref.includes(event.id)) {
        groupsToThisEvent.push(group);
      }
    }
    const totalNumPlayers: number = groupsToThisEvent.reduce((total, ele) => {
      return total + ele.size;
    }, 0);

    if (totalNumPlayers < event.min || totalNumPlayers === 0) {
      continue;
    }
    let numPlayers = 0;
    const assignedGroups: Group[] = [];
    const maxLoops = 10;
    let numLoops = 0;

    while (numPlayers < event.max) {
      const randomInd = Math.floor(Math.random() * groupsToThisEvent.length);
      const randomGroup = groupsToThisEvent[randomInd];
      if (!randomGroup) {
        break;
      }
      if (randomGroup.size + numPlayers <= event.max) {
        assignedGroups.push(randomGroup);
        numPlayers = numPlayers + randomGroup.size;
        groupsToThisEvent = groupsToThisEvent.filter(
          (ele) => ele.id !== randomGroup.id,
        );
      } else {
        numLoops = numLoops + 1;
      }
      if (numLoops > maxLoops || groupsToThisEvent.length < 1) {
        break;
      }
    }

    if (numPlayers >= event.min) {
      for (const group of assignedGroups) {
        getById(assignment, group.id).assignment = event.id;
        // remove group from the groupscopy
        groupsCopy = groupsCopy.filter((ele) => ele.id !== group.id);
      }
    }
  }

  return assignment;
}
