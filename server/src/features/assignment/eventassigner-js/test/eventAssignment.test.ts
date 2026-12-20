import { describe, expect, it } from "vitest";
import { PadgRandomAssignResult } from "server/types/assignmentTypes";
// eslint-disable-next-line import/named
import { eventAssignment } from "../eventAssignment";
import { input } from "./padgInput";

describe("#eventAssignment", () => {
  describe("With simple input", () => {
    it("should assign every group to their first preference and return arrangement", () => {
      const res = eventAssignment(input) as PadgRandomAssignResult[];
      expect(res[0].assignment).toBe(input.groups[0].pref[0]);
      expect(res[1].assignment).toBe(input.groups[1].pref[0]);
      expect(res[2].assignment).toBe(input.groups[2].pref[0]);
    });
  });
});
