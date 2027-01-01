import {
  Event,
  Group,
  PadgRandomAssignResult,
  id,
} from "server/types/assignmentTypes";
import { countPlayersInEvent } from "./countPlayersInEvent";
import { PhantomEvents, UnassignedGroups, UpdatedObjects } from "./typings";

function updateGroupsAfterAssignment(
  events: readonly Event[],
  phantomEvents: PhantomEvents,
  groups: readonly Group[],
  unassignedGroups: UnassignedGroups,
  assignment: PadgRandomAssignResult[],
  assignedGroup: Group,
  assignedEventId: id,
  runmode: "real" | "phantomToReal",
): UpdatedObjects {
  /* if there is a phantom event need to handle every group in the event
     otherwise it is enough to handle just the assigned group.
     Therefore check first is the event a phantom event */

  // Define variables that are returned

  const returnEvents = events;
  const returnPhantomEvents = phantomEvents;
  const returnGroups = groups;
  let returnDeficit = 0;
  const returnAssignment = assignment;
  const returnUnassignedGroups = unassignedGroups;

  if (runmode === "phantomToReal") {
    /* This event was a phantom event but now has enough groups to be a real event
     Remove all the groups in the event from all other events they are set */
    returnPhantomEvents.removeEntry(assignedEventId);
    const assignedEventInd = returnEvents.findIndex(
      (event) => event.id === assignedEventId,
    );

    // set every group's assignment
    for (const group of returnEvents[assignedEventInd]!.groups) {
      const assignmentIndTemp = returnAssignment.findIndex(
        (a) => a.id === group,
      );
      returnAssignment[assignmentIndTemp]!.assignment = assignedEventId;
    }
    // remove every assigned group from other events they are set to
    for (const assignedGroupId of returnEvents[assignedEventInd]!.groups) {
      for (const event of returnEvents) {
        if (event.id !== assignedEventId) {
          const numPlayersBefore = countPlayersInEvent(
            returnGroups,
            returnEvents,
            event.id,
          );
          event.groups = event.groups.filter((g) => g !== assignedGroupId);

          const numPlayersAfter = countPlayersInEvent(
            returnGroups,
            returnEvents,
            event.id,
          );
          // set event to phantom event if there is not enough players anymore
          if (
            numPlayersAfter < numPlayersBefore &&
            numPlayersAfter < event.min &&
            numPlayersAfter > 0
          ) {
            if (!returnPhantomEvents.includesEvent(event)) {
              returnPhantomEvents.createEntry({
                id: event.id,
                min: event.min,
                max: event.max,
              });
            }

            // remove assigments

            for (const assignmentEntry of returnAssignment) {
              if (assignmentEntry.assignment === event.id) {
                assignmentEntry.assignment = -1;
              }
            }
          }
        }
      }
    }
  } else {
    // Remove the assigned group from every other event they are set
    for (const event of returnEvents) {
      if (event.id !== assignedEventId) {
        const numPlayersBefore = countPlayersInEvent(
          returnGroups,
          returnEvents,
          event.id,
        );
        event.groups = event.groups.filter(
          (group) => group !== assignedGroup.id,
        );
        const numPlayersAfter = countPlayersInEvent(
          returnGroups,
          returnEvents,
          event.id,
        );

        // Check did the event fall into a phantom event due to the group being removed
        if (numPlayersAfter < numPlayersBefore && numPlayersAfter < event.min) {
          if (
            numPlayersAfter > 0 &&
            !returnPhantomEvents.includesEvent(event)
          ) {
            returnPhantomEvents.createEntry({
              id: event.id,
              min: event.min,
              max: event.max,
            });
          }
          if (
            numPlayersAfter === 0 &&
            returnPhantomEvents.includesEvent(event)
          ) {
            returnPhantomEvents.removeEntry(event.id);
          }
          // if any group had this event as an assignment remove it
          for (const assignmentEntry of returnAssignment) {
            if (assignmentEntry.assignment === event.id) {
              assignmentEntry.assignment = -1;
            }
          }
        }
      }
    }
  }

  /* Check that every group not in any event is in unassigned groups */
  for (const group of returnGroups) {
    let groupIsInEvents = 0;
    for (const event of returnEvents) {
      if (event.groups.includes(group.id)) {
        groupIsInEvents = 1;
      }
    }
    if (!groupIsInEvents && !returnUnassignedGroups.includes(group)) {
      returnUnassignedGroups.push(group);
    }
  }

  /* Check that deficit equals sum ( event min - numPlayers in event)
  over the set of phantom events */
  if (returnPhantomEvents.length > 0) {
    returnPhantomEvents.forEach((pevent) => {
      // find the players attending to this event
      const numPlayers = countPlayersInEvent(
        returnGroups,
        returnEvents,
        pevent.id,
      );

      returnDeficit += pevent.min - numPlayers;
    });
  }
  return {
    returnEvents,
    returnPhantomEvents,
    returnGroups,
    returnDeficit,
    returnAssignment,
    returnUnassignedGroups,
  };
}

export { updateGroupsAfterAssignment };
