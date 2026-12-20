import { Event, Group, id } from "server/types/assignmentTypes";

export type PhantomEvent = Pick<Event, "id" | "min" | "max">;

export interface PhantomEvents extends Array<PhantomEvent> {
  createEntry: (newEntry: PhantomEvent) => void;
  removeEntry: (eventid: id) => void;
  includesEvent: (event: PhantomEvent) => number;
}

export interface UnassignedGroups extends Array<Group> {
  countPlayers: () => number;
  removeGroup: (groupId: id) => UnassignedGroups;
}

export interface AttendingGroup {
  id: id;
  size: number;
  assignment?: id;
  assignemnt?: id;
}

export interface CheckResult {
  result: number;
  events: id[];
  flag: string;
}
