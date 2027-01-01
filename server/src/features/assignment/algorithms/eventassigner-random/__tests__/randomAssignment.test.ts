import { countBy } from "remeda";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockData } from "server/features/assignment/algorithms/eventassigner-random/__data__/mockData";
import { randomAssignment } from "server/features/assignment/algorithms/eventassigner-random/randomAssignment";
import { Input } from "server/features/assignment/algorithms/eventassigner-random/typings/input";

afterEach(() => {
  vi.restoreAllMocks();
});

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
      () => randomAssignment(input)[0]!.assignment,
    );
    expect(new Set(assignments)).toEqual(new Set(["first", "second"]));
  });

  it("should give every group the same chance", () => {
    const groupIds = ["first", "middle", "last"];
    const input: Input = {
      ...mockData,
      groups: groupIds.map((groupId) => {
        return { id: groupId, size: 1, pref: ["event"] };
      }),
      events: [{ id: "event", min: 1, max: 1, groups: [] }],
    };
    // Evenly spread random values, so each group should get exactly a third of them
    const winners = Array.from({ length: 300 }, (_, index) => {
      vi.spyOn(Math, "random").mockReturnValue((index + 0.5) / 300);
      return randomAssignment(input).find(
        ({ assignment }) => assignment === "event",
      )?.id;
    });
    expect(countBy(winners, (winner) => winner)).toEqual({
      first: 100,
      middle: 100,
      last: 100,
    });
  });
});
