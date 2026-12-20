import { describe, expect, it } from "vitest";
import { mockData } from "server/features/assignment/eventassigner-random/__data__/mockData";
import { randomAssignment } from "server/features/assignment/eventassigner-random/randomAssignment";
import { Input } from "server/features/assignment/eventassigner-random/typings/input";

describe("randomAssignment", () => {
  it("should find the best assignment in some of its rounds", () => {
    const results = Array.from({ length: 100 }, () =>
      randomAssignment(mockData),
    );
    expect(results).toContainEqual([
      { id: 1, assignment: 1 },
      { id: 2, assignment: 2 },
      { id: 3, assignment: 3 },
    ]);
  });

  it("should vary the order in which it fills the events", () => {
    const input: Input = {
      ...mockData,
      groups: [{ id: "group", size: 1, pref: ["first", "second"] }],
      events: [
        { id: "first", min: 1, max: 1, groups: [] },
        { id: "second", min: 1, max: 1, groups: [] },
      ],
    };
    const assignments = Array.from(
      { length: 100 },
      () => randomAssignment(input)[0].assignment,
    );
    expect(new Set(assignments)).toEqual(new Set(["first", "second"]));
  });
});
