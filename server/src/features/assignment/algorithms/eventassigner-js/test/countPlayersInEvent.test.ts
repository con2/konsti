import { describe, expect, it } from "vitest";
import { countPlayersInEvent } from "server/features/assignment/algorithms/eventassigner-js/countPlayersInEvent";
import { eventWithGroups, groups } from "./groupAndEventInputs";

describe("With groups and events with assigned groups", () => {
  it("should return 5", () => {
    expect(countPlayersInEvent(groups, eventWithGroups, 12)).toBe(5);
  });
  it("should return 0 with empty groups array", () => {
    expect(countPlayersInEvent(groups, eventWithGroups, 5)).toBe(0);
  });
  it("should return sum of group sizes when assignedgroups has more than one group", () => {
    expect(countPlayersInEvent(groups, eventWithGroups, 3)).toBe(3);
  });
});
