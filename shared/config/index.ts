import { ClientConfig, clientConfig } from "shared/config/clientConfig";
import { eventConfig } from "shared/config/eventConfig";
import { EventConfig } from "shared/config/eventConfigTypes";
import { SentryConfig, sentryConfig } from "shared/config/sentryConfig";

export const config = {
  client: (): ClientConfig => clientConfig,
  sentry: (): SentryConfig => sentryConfig,
  event: (): EventConfig => eventConfig,
};
