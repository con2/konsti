import { Event } from "./typings/event";
import { Group } from "./typings/group";
import { id } from "./typings/id";

export function countPlayersInEvent(
  groups: Group[],
  events: Event[],
  eventId: id,
): number {
  const eInd: number = events.findIndex((e) => e.id === eventId);
  // return -1 if the event was not found
  if (eInd === -1) {
    return -1;
  }

  // return 0 if there are no groups in the event
  if (events[eInd]!.groups.length === 0) {
    return 0;
  }
  // sum up the individual group sizes
  const playerCount: number = events[eInd]!.groups.reduce(
    (total: number, groupId: id) =>
      total + groups[groups.findIndex((g) => g.id === groupId)]!.size,
    0,
  );

  return playerCount;
}
