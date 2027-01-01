import { describe, expect, it } from "vitest";
import { checkInput } from "server/features/assignment/algorithms/eventassigner-js/checkInput";
import { PadgInput } from "server/types/assignmentTypes";
import {
  correctInput,
  inputWithDuplicateIdInEvents,
  inputWithNoMaxInEvents,
  inputWithNoMinInEvents,
  inputWithOnlyL,
  inputWithWrongPref,
  inputWithWrongPrefId,
  inputWithoutGroups,
} from "./inputExamples";

describe("#checkInput", () => {
  describe("with correct input", () => {
    it("should return 1", () => {
      expect(checkInput(correctInput as unknown as PadgInput)).toBe(1);
    });
  });
  describe("without events", () => {
    it("should return 0", () => {
      expect(checkInput(inputWithOnlyL as unknown as PadgInput)).toBe(0);
    });
  });
  describe("with events", () => {
    it("should return 0 when an event does not have min", () => {
      expect(checkInput(inputWithNoMinInEvents as unknown as PadgInput)).toBe(
        0,
      );
    });
    it("should return 0 when an event does not have max", () => {
      expect(checkInput(inputWithNoMaxInEvents as unknown as PadgInput)).toBe(
        0,
      );
    });
    it("should return 0 when an event does have duplicate ID", () => {
      expect(
        checkInput(inputWithDuplicateIdInEvents as unknown as PadgInput),
      ).toBe(0);
    });
  });
  describe("without groups", () => {
    it("should return 0", () => {
      expect(checkInput(inputWithoutGroups as unknown as PadgInput)).toBe(0);
    });
  });
  describe("with groups", () => {
    it("should return 0 when preference is a number", () => {
      expect(checkInput(inputWithWrongPref as unknown as PadgInput)).toBe(0);
    });
    it("should return 0 when pref id does not map to event id", () => {
      expect(checkInput(inputWithWrongPrefId as unknown as PadgInput)).toBe(0);
    });
  });
});
