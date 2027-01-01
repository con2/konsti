import { describe, expect, it } from "vitest";
import { realData } from "server/features/assignment/algorithms/eventassigner-random/__data__/realData";
import { eventAssignment } from "server/features/assignment/algorithms/eventassigner-random/eventAssignment";
import { scoreAssignment } from "server/features/assignment/algorithms/eventassigner-random/scoreAssignment";
import { AssignmentElement } from "server/features/assignment/algorithms/eventassigner-random/typings/assignment";

describe("eventAssignment", () => {
  it("should return an assignment", () => {
    const result = eventAssignment(realData);
    expect(Array.isArray(result)).toBe(true);
    const score = scoreAssignment(result as AssignmentElement[], realData.L);
    expect(score).toBeGreaterThan(0);
  });
});
