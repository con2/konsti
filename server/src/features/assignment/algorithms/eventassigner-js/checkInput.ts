import { id } from "server/types/assignmentTypes";
import { UncheckedInput } from "./typings";

const checkInput = (input: UncheckedInput): number => {
  if (input.events === undefined) {
    return 0;
  }
  // Check that events have min, max
  for (const event of input.events) {
    if (
      event.min === undefined ||
      event.max === undefined ||
      event.id === undefined
    ) {
      return 0;
    }
  }

  // Check that events have unique ids
  const eventIds: (id | undefined)[] = [];
  for (const event of input.events) {
    if (eventIds.includes(event.id)) {
      return 0;
    }
    eventIds.push(event.id);
  }

  if (input.groups === undefined) {
    return 0;
  }

  // Check that groups have unique ids
  const groupIds: (id | undefined)[] = [];
  for (const group of input.groups) {
    if (groupIds.includes(group.id)) {
      return 0;
    }
    groupIds.push(group.id);
  }

  // Check that every group has a preferences and size

  for (const group of input.groups) {
    if (typeof group.size !== "number" || group.pref === undefined) {
      return 0;
    }
    if (group.pref.constructor !== Array) {
      return 0;
    }
    // Check that every preference maps to event id
    for (const pref of group.pref) {
      if (!eventIds.includes(pref)) {
        return 0;
      }
    }
  }

  // Check that  updateL exists
  if (typeof input.updateL !== "function") {
    return 0;
  }
  return 1;
};

export { checkInput };
