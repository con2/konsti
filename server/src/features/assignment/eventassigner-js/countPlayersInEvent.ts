import { Event, Group } from "server/types/assignmentTypes";

function countPlayersInEvent(
  groups: readonly Group[],
  events: readonly Event[],
  eventId: Event["id"],
): number {
  const eInd = events.findIndex((e) => e.id === eventId);
  // return 0 if there are no groups in the event
  if (events[eInd]!.groups.length === 0) {
    return 0;
  }
  // sum up the individual group sizes
  const playerCount = events[eInd]!.groups.reduce(
    (total: number, id) =>
      total + groups[groups.findIndex((g) => g.id === id)]!.size,
    0,
  );

  return playerCount;
}

export { countPlayersInEvent };
