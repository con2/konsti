import { AssignmentElement } from "./assignment";
import { Event } from "./event";
import { Group } from "./group";
import { id } from "./id";
import { ListElement } from "./list";

export interface Input {
  groups: Group[];
  events: Event[];
  L: ListElement[];
  updateL: (input: UpdateLInput) => ListElement[];
  assignmentRounds: number;
}

interface UpdateLInput {
  groups: Group[];
  events: Event[];
  assignment: AssignmentElement[];
  unassignedGroups: Group[];
  L: ListElement[];
  groupId: id;
}

// What a caller may hand over before the input check has passed
export interface UncheckedInput {
  groups?: Partial<Group>[];
  events?: Partial<Event>[];
  L?: Partial<ListElement>[];
  updateL?: Input["updateL"];
  assignmentRounds?: number;
}
