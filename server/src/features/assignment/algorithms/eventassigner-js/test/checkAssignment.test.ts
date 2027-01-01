import { describe, expect, it } from "vitest";
import { checkAssignment } from "server/features/assignment/algorithms/eventassigner-js/checkAssignment";
import {
  correctAssignment,
  correctInput,
  wrongAssignment,
} from "./inputExamples";

describe("With correct assignment", () => {
  it("should return 1 as result", () => {
    const assignmentCheck = checkAssignment(
      correctAssignment,
      correctInput.events,
      correctInput.groups,
    );
    expect(assignmentCheck.result).toBe(1);
  });
});

describe("With wrong assignment", () => {
  const assignmentCheck = checkAssignment(
    wrongAssignment,
    correctInput.events,
    correctInput.groups,
  );
  it("should return 0 as a result", () => {
    expect(assignmentCheck.result).toBe(0);
  });
  it("should have id 1 in events array", () => {
    expect(assignmentCheck.events).toContain(1);
  });
});

describe("With an event both below its minimum and above its maximum", () => {
  it("should list the event once", () => {
    const assignmentCheck = checkAssignment(
      [{ id: 1, assignment: 1 }],
      [{ id: 1, min: 3, max: 1, groups: [1] }],
      [{ id: 1, size: 2, pref: [1] }],
    );
    expect(assignmentCheck.events).toEqual([1]);
  });
});

describe("With an event below its minimum and a group that would fit in another one", () => {
  it("should still return 0 as a result", () => {
    const assignmentCheck = checkAssignment(
      [{ id: 1, assignment: 1 }],
      [
        { id: 1, min: 3, max: 5, groups: [1] },
        { id: 2, min: 1, max: 5, groups: [] },
      ],
      [{ id: 1, size: 1, pref: [1, 2] }],
    );
    expect(assignmentCheck.result).toBe(0);
  });
});
