import { describe, expect, it } from "vitest";
import {
  realAssignment,
  realData,
} from "server/features/assignment/algorithms/eventassigner-random/__data__/realData";
import { checkAssignment } from "server/features/assignment/algorithms/eventassigner-random/checkAssignment";

describe("checkAssignment", () => {
  it("should return 1", () => {
    const result = checkAssignment(
      realAssignment,
      realData.events,
      realData.groups,
    );
    expect(result.value).toEqual(1);
  });
});
