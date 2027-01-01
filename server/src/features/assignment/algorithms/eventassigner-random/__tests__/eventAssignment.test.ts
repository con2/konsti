import { describe, expect, it } from "vitest";
import { mockData } from "server/features/assignment/algorithms/eventassigner-random/__data__/mockData";
import { eventAssignment } from "server/features/assignment/algorithms/eventassigner-random/eventAssignment";

describe("eventAssignment", () => {
  it("should return best assignment", () => {
    const result = eventAssignment(mockData);
    expect(result).toEqual([
      { id: 1, assignment: 1 },
      { id: 2, assignment: 2 },
      { id: 3, assignment: 3 },
    ]);
  });
});
