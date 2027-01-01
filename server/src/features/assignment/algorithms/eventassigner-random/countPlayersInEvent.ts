import { getById } from "server/features/assignment/algorithms/getById";
import { Event } from "./typings/event";
import { Group } from "./typings/group";
import { id } from "./typings/id";

export function countPlayersInEvent(
  groups: Group[],
  events: Event[],
  eventId: id,
): number {
  const event = events.find((e) => e.id === eventId);
  // return -1 if the event was not found
  if (!event) {
    return -1;
  }

  // return 0 if there are no groups in the event
  if (event.groups.length === 0) {
    return 0;
  }
  // sum up the individual group sizes
  const playerCount: number = event.groups.reduce(
    (total: number, groupId: id) => total + getById(groups, groupId).size,
    0,
  );

  return playerCount;
}
