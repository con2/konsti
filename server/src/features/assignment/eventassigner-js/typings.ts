import {
  Event,
  Group,
  PadgInput,
  PadgRandomAssignResult,
  id,
} from "server/types/assignmentTypes";

type PhantomEvent = Pick<Event, "id" | "min" | "max">;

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

export interface UpdatedObjects {
  returnEvents: readonly Event[];
  returnPhantomEvents: PhantomEvents;
  returnGroups: readonly Group[];
  returnDeficit: number;
  returnAssignment: PadgRandomAssignResult[];
  returnUnassignedGroups: UnassignedGroups;
}

export interface CheckResult {
  result: number;
  events: id[];
  flag: string;
}

// What a caller may hand over before the input check has passed
export interface UncheckedInput {
  events?: readonly Partial<Event>[];
  groups?: readonly Partial<Group>[];
  updateL?: PadgInput["updateL"];
}
