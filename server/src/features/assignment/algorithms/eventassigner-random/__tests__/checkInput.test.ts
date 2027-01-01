import { omit } from "remeda";
import { describe, expect, it } from "vitest";
import { mockData } from "server/features/assignment/algorithms/eventassigner-random/__data__/mockData";
import { checkInput } from "server/features/assignment/algorithms/eventassigner-random/checkInput";
import { Input } from "server/features/assignment/algorithms/eventassigner-random/typings/input";

const getTestData = (): Input => {
  // updateL is copied separately because a function cannot be cloned
  return {
    ...structuredClone(omit(mockData, ["updateL"])),
    updateL: mockData.updateL,
  };
};

describe("checkInputs", () => {
  it("should return 1 if the input is correct", () => {
    const result = checkInput(mockData);
    expect(result.value).toEqual(1);
  });
  it("should return 0 if groups is not inserted", () => {
    const result = checkInput(omit(getTestData(), ["groups"]));
    expect(result.value).toEqual(0);
    expect(result.msg.length).not.toEqual(0);
  });
  it("should return 0 if events is not inserted", () => {
    const result = checkInput(omit(getTestData(), ["events"]));
    expect(result.value).toEqual(0);
    expect(result.msg.length).not.toEqual(0);
  });
  it("should return 0 if list is not defined", () => {
    const result = checkInput(omit(getTestData(), ["L"]));
    expect(result.value).toEqual(0);
    expect(result.msg.length).not.toEqual(0);
  });
  it("should return 0 if event field in list does not map to an actual event", () => {
    const testData = getTestData();
    testData.L[0]!.event = 9;
    const result = checkInput(testData);
    expect(result.value).toEqual(0);
    expect(result.msg.length).not.toEqual(0);
  });
  it("should return 0 if event field in a list is not the groups preference", () => {
    const testData = getTestData();
    testData.L[3]!.event = 1;
    const result = checkInput(testData);
    expect(result.value).toEqual(0);
    expect(result.msg.length).not.toEqual(0);
  });
  it("should return 0 if updateL is not in input", () => {
    const result = checkInput(omit(getTestData(), ["updateL"]));
    expect(result.value).toEqual(0);
    expect(result.msg.length).not.toEqual(0);
  });
});
