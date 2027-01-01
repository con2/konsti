import { CheckResult } from "./typings/checkResult";
import { id } from "./typings/id";
import { UncheckedInput } from "./typings/input";

export function checkInput(input: UncheckedInput): CheckResult {
  const result: CheckResult = { value: 0, msg: "" };
  if (input.events === undefined) {
    result.msg = "Input has no events array";
    return result;
  }
  // Check that events have min, max
  for (let eventId = 0; eventId < input.events.length; eventId += 1) {
    const event = input.events[eventId]!;
    if (
      event.min === undefined ||
      event.max === undefined ||
      event.id === undefined
    ) {
      result.msg = `event in index ${eventId} is missing min, max and/or id`;
      return result;
    }
  }

  // Check that events have unique ids
  const eventIds: (id | undefined)[] = [];
  for (let eventId = 0; eventId < input.events.length; eventId += 1) {
    const event = input.events[eventId]!;
    if (eventIds.includes(event.id)) {
      result.msg = `Event ids are not unique. First duplicate id found in index ${eventId}`;
      return result;
    }
    eventIds.push(event.id);
  }

  if (input.groups === undefined) {
    result.msg = "Input has no groups array";
    return result;
  }

  // Check that groups have unique ids
  const groupIds: (id | undefined)[] = [];
  for (let groupId = 0; groupId < input.groups.length; groupId += 1) {
    const group = input.groups[groupId]!;
    if (groupIds.includes(group.id)) {
      result.msg = `Group ids are not unique. First duplicate id found in index ${groupId}`;
      return result;
    }
    groupIds.push(group.id);
  }

  // Check that every group has a preferences and size

  for (let groupId = 0; groupId < input.groups.length; groupId += 1) {
    const group = input.groups[groupId]!;
    if (typeof group.size !== "number" || group.pref === undefined) {
      result.msg = `Group in index ${groupId} is missing either size or preference array`;
      return result;
    }
    if (group.pref.constructor !== Array) {
      result.msg = `The preference of group in index ${groupId} is not an array`;
      return result;
    }
    // Check that every preference maps to event id
    for (let prefId = 0; prefId < group.pref.length; prefId += 1) {
      if (!eventIds.includes(group.pref[prefId])) {
        result.msg = `The preference in index ${prefId} of group in index ${groupId} does not map into a correct event id`;
        return result;
      }
    }
  }

  // check that L (list) exists
  if (input.L === undefined) {
    result.msg = `input has no L (list)`;
    return result;
  }

  // Check that list elements have id, size, event, gain
  for (let ind = 0; ind < input.L.length; ind += 1) {
    const listElement = input.L[ind]!;
    if (
      listElement.id === undefined ||
      listElement.size === undefined ||
      listElement.gain === undefined
    ) {
      result.msg = `List element in index ${ind} is missing min, id, size or gain`;
      return result;
    }

    // Check that the event field maps to an actual event and that it is included in
    // the groups preferences
    if (
      listElement.event === undefined ||
      input.events.filter((ele) => ele.id === listElement.event).length === 0
    ) {
      result.msg = `event field in List element in index ${ind} does not map to any event in events array`;
      return result;
    }

    const groupInd: number = input.groups.findIndex(
      (ele) => ele.id === listElement.id,
    );

    if (!input.groups[groupInd]!.pref?.includes(listElement.event)) {
      result.msg = `Event field in List element in index ${ind} is not included in the groups preferences`;
      return result;
    }
  }
  // Check that updateL exists
  if (typeof input.updateL !== "function") {
    result.msg = `Input has no updateL function`;
    return result;
  }

  // Check that assignmentRounds exists

  if (typeof input.assignmentRounds !== "number") {
    result.msg = `Input has no assignmentRounds`;
    return result;
  }

  // everything is ok
  result.value = 1;
  result.msg = `Input ok`;
  return result;
}
