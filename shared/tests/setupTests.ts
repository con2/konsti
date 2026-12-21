import { beforeEach } from "vitest";
import { eventConfig } from "shared/config/eventConfig";
import { sentryConfig } from "shared/config/sentryConfig";

beforeEach(() => {
  sentryConfig.reset();
  eventConfig.reset();
});
