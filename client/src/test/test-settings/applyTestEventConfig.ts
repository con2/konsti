import { eventConfig } from "shared/config/eventConfig";
import {
  TestEventConfigJson,
  TestEventConfigSchema,
} from "shared/test-types/api/testEventConfig";

// Replaces rather than adds to the earlier override, matching what the server holds
export const applyTestEventConfig = (json: TestEventConfigJson): boolean => {
  const result = TestEventConfigSchema.safeParse(json);
  if (!result.success) {
    return false;
  }
  eventConfig.reset();
  eventConfig.override(result.data);
  return true;
};
