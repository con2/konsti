import { z } from "zod";
import { eventConfig } from "shared/config/eventConfig";
import {
  TestEventConfig,
  TestEventConfigJson,
  TestEventConfigSchema,
} from "shared/test-types/api/testEventConfig";

let current: TestEventConfig = {};

export const setTestEventConfig = (override: TestEventConfig): void => {
  current = override;
  eventConfig.reset();
  eventConfig.override(override);
};

export const getTestEventConfigJson = (): TestEventConfigJson => {
  return z.encode(TestEventConfigSchema, current);
};
