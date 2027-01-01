import { getById } from "server/features/assignment/algorithms/getById";
import { Event, Group } from "server/types/assignmentTypes";

function countPlayersInEvent(
  groups: readonly Group[],
  events: readonly Event[],
  eventId: Event["id"],
): number {
  const event = getById(events, eventId);
  // return 0 if there are no groups in the event
  if (event.groups.length === 0) {
    return 0;
  }
  // sum up the individual group sizes
  const playerCount = event.groups.reduce(
    (total: number, id) => total + getById(groups, id).size,
    0,
  );

  return playerCount;
}

export { countPlayersInEvent };
