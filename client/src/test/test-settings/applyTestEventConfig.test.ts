import { expect, test } from "vitest";
import { eventConfig } from "shared/config/eventConfig";
import { applyTestEventConfig } from "client/test/test-settings/applyTestEventConfig";

test("should apply the batches as a map", () => {
  applyTestEventConfig({
    startTimesByParentIds: [["parent-id", "2027-07-30T12:00:00.000Z"]],
  });

  expect(eventConfig.get().startTimesByParentIds).toEqual(
    new Map([["parent-id", "2027-07-30T12:00:00.000Z"]]),
  );
});

test("should drop what an earlier override set", () => {
  const liveTagDropdown = eventConfig.get().enableTagDropdown;
  applyTestEventConfig({ enableTagDropdown: !liveTagDropdown });

  applyTestEventConfig({ phaseGap: 30 });

  expect(eventConfig.get()).toMatchObject({
    enableTagDropdown: liveTagDropdown,
    phaseGap: 30,
  });
});

test("should leave the config alone when the override does not parse", () => {
  applyTestEventConfig({ phaseGap: 30 });

  const applied = applyTestEventConfig({ eventStartTime: "tomorrow" });

  expect(applied).toBe(false);
  expect(eventConfig.get().phaseGap).toBe(30);
});
