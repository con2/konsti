import { getById } from "server/features/assignment/algorithms/getById";
import {
  ListItem,
  PadgInput,
  PadgRandomAssignResult,
} from "server/types/assignmentTypes";
import { countPlayersInEvent } from "./countPlayersInEvent";
import { PhantomEvents, UnassignedGroups } from "./typings";
import { updateGroupsAfterAssignment } from "./updateGroupsAfterAssignment";

function padgOpt(input: PadgInput): PadgRandomAssignResult[] {
  let {
    groups,
    events,
    list,
    // eslint-disable-next-line prefer-const
    updateL,
  } = input;

  let assignment = groups.map((group) => {
    const returnObject = {} as PadgRandomAssignResult;
    returnObject.id = group.id;
    returnObject.assignment = -1;
    return returnObject;
  });

  let phantomEvents = [] as unknown as PhantomEvents; // Phantom events

  // function definitions for PhantomEvents
  phantomEvents.createEntry = (newEntry) => {
    //  function to create a new entry to S
    phantomEvents.push({
      id: newEntry.id,
      min: newEntry.min,
      max: newEntry.max,
    });
  };

  phantomEvents.removeEntry = (eventid) => {
    const ind = phantomEvents.findIndex((ele) => ele.id === eventid);
    phantomEvents.splice(ind, 1);
  };

  phantomEvents.includesEvent = (event) => {
    // check if event named eventName is in P
    if (phantomEvents.filter((e) => e.id === event.id).length === 1) {
      return 1;
    }
    return 0;
  };

  // define deficit

  let deficit = 0;

  // initialize V to be the same as groups
  let unassignedGroups = groups.slice() as UnassignedGroups;
  unassignedGroups.countPlayers = () =>
    unassignedGroups.reduce((total, group) => total + group.size, 0);
  unassignedGroups.removeGroup = (groupId) => {
    const returnArray = unassignedGroups.filter(
      (group) => group.id !== groupId,
    ) as UnassignedGroups;
    returnArray.countPlayers = () =>
      returnArray.reduce((total, group) => total + group.size, 0);
    returnArray.removeGroup = unassignedGroups.removeGroup;
    return returnArray;
  };
  // MAIN LOOP STARTS HERE

  list = list.filter((ele) => ele.gain > 0);

  while (list.length > 0) {
    const listElement = (list as ListItem[]).pop();
    if (!listElement) {
      break;
    }
    const event = getById(events, listElement.event);
    const group = getById(groups, listElement.id);
    const assignmentEntry = getById(assignment, listElement.id);
    /* listElement is the last index of LL

     check if there are enough people signed up for this game
     in order to avoid matching some group with this event
     without hope of this event ever happening */

    const numPlayersToThisEvent = groups.reduce((total, g) => {
      if (g.pref.includes(listElement.event)) {
        return total + g.size;
      }
      return total;
    }, 0);

    if (listElement.gain === 0 || numPlayersToThisEvent < event.min) {
      // consider only cases where adding u to event increases happiness
      // and those where there is even theoretically possible to have
      // minimum number of players
      continue;
    }

    if (
      assignmentEntry.assignment === -1 &&
      countPlayersInEvent(groups, events, listElement.event) +
        listElement.size <=
        event.max
    ) {
      // group in listElement is not assigned and there is space in the event where we try to place

      // const playersBefore =
      if (countPlayersInEvent(groups, events, listElement.event) === 0) {
        // no players in this event

        if (
          deficit + (event.min - listElement.size) <
          unassignedGroups.countPlayers()
        ) {
          // adding listElement to this event does not decrease deficit over critical size
          // since event is not yet real event add it to P
          // add to deficit how much space was left over in this event and update deficit
          deficit += event.min - listElement.size;
          if (phantomEvents.includesEvent(event) === 0) {
            const newPEntry = {
              id: event.id,
              min: event.min,
              max: event.max,
            };
            phantomEvents.createEntry(newPEntry);
          }
        } else {
          continue;
        }
      } else if (phantomEvents.includesEvent(event) === 1) {
        // event has players, decrease deficit
        deficit -= listElement.size;
      }
      event.groups.push(listElement.id);

      unassignedGroups = unassignedGroups.removeGroup(listElement.id);
      if (
        countPlayersInEvent(groups, events, listElement.event) >= event.min &&
        phantomEvents.includesEvent(event) === 0
      ) {
        // this event is not a phantom event, set M(u) to a
        assignmentEntry.assignment = listElement.event;
        const updatedObjects = updateGroupsAfterAssignment(
          events,
          phantomEvents,
          groups,
          unassignedGroups,
          assignment,
          group,
          listElement.event,
          "real",
        );
        groups = updatedObjects.returnGroups;
        events = updatedObjects.returnEvents;
        deficit = updatedObjects.returnDeficit;
        unassignedGroups = updatedObjects.returnUnassignedGroups;
        phantomEvents = updatedObjects.returnPhantomEvents;
        assignment = updatedObjects.returnAssignment;
      }

      if (
        countPlayersInEvent(groups, events, listElement.event) >= event.min &&
        phantomEvents.includesEvent(event) === 1
      ) {
        // this event is a phantom event but has now enough players to be a real event
        assignmentEntry.assignment = listElement.event;
        const updatedObjects = updateGroupsAfterAssignment(
          events,
          phantomEvents,
          groups,
          unassignedGroups,
          assignment,
          group,
          listElement.event,
          "phantomToReal",
        );
        groups = updatedObjects.returnGroups;
        events = updatedObjects.returnEvents;
        deficit = updatedObjects.returnDeficit;
        unassignedGroups = updatedObjects.returnUnassignedGroups;
        phantomEvents = updatedObjects.returnPhantomEvents;
        assignment = updatedObjects.returnAssignment;
      }

      // Update list LL if there was no assignment
      if (assignmentEntry.assignment === -1) {
        list = updateL({
          groups,
          events,
          assignment,
          unassignedGroups,
          deficit,
          list,
          groupId: listElement.id,
        });
      }
    }
  }

  return assignment;
}

export { padgOpt };
