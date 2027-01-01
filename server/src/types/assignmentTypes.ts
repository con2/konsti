import { ListElement } from "server/features/assignment/algorithms/eventassigner-random/typings/list";

export interface Group {
  id: id; // Group id
  size: number; // Group size
  pref: id[]; // Program item lottery sign-ups (program item id)
}

export interface Event {
  id: id; // program item id
  min: number; // program item min attendees
  max: number; // program item max attendees
  // TODO: Should be 'groups: readonly Group[]' for PADG but changed to match eventassigner-random types
  // TODO: Groups parameter is not used so this doesn't matter
  groups: id[];
}

export interface ListItem {
  id: id; // group id
  size: number; // group size
  event: id; // program item id for the signed program item
  gain: number; // preference: 1st choice => 1, 2nd choice => 0.5, 3rd choice => 0.33
}

export interface RandomAssignUpdateLInput {
  groups: Group[];
  events: Event[];
  assignment: PadgRandomAssignResult[];
  unassignedGroups: Group[];
  L: ListElement[];
  groupId: id;
}

export interface PadgInput {
  groups: readonly Group[];
  events: readonly Event[];
  list: readonly ListItem[];
  updateL: (input: PadgUpdateLInput) => readonly ListItem[];
}

export interface PadgUpdateLInput {
  groups: readonly Group[];
  events: readonly Event[];
  assignment: readonly PadgRandomAssignResult[];
  unassignedGroups: readonly Group[];
  deficit: number;
  list: readonly ListItem[];
  groupId: id;
}

export interface PadgRandomAssignResult {
  id: id; // group id
  assignment: id; // assigned program item id
}

export type id = string | number;

export interface PadgError {
  result: 0;
  events: id[];
  flag: string;
}
