import { describe, expect, it } from "vitest";
import { padgOpt } from "server/features/assignment/algorithms/eventassigner-js/padg";
import { id } from "server/types/assignmentTypes";
import { input } from "./padgInput";

describe("#padg", () => {
  describe("With simple input", () => {
    it("should assign every group to their first preference", () => {
      const res = padgOpt(input);
      expect(res[0]!.assignment).toBe(input.groups[0]!.pref[0]);
      expect(res[1]!.assignment).toBe(input.groups[1]!.pref[0]);
      expect(res[2]!.assignment).toBe(input.groups[2]!.pref[0]);
    });
  });
});

describe("With a group placed in an event that is still below its minimum", () => {
  it("should no longer count the group as unassigned", () => {
    const unassignedIds: id[][] = [];
    padgOpt({
      groups: [
        { id: "placed", size: 1, pref: ["event"] },
        { id: "waiting", size: 1, pref: ["event"] },
      ],
      events: [{ id: "event", min: 2, max: 2, groups: [] }],
      list: [{ id: "placed", size: 1, event: "event", gain: 1 }],
      updateL: (updateInput) => {
        unassignedIds.push(updateInput.unassignedGroups.map((g) => g.id));
        return updateInput.list;
      },
    });
    expect(unassignedIds).toEqual([["waiting"]]);
  });
});
