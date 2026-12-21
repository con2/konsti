import { init } from "@sentry/node";
import { sentryConfig, sentryDataCollection } from "shared/config/sentryConfig";
import { getServerEnv } from "server/config/serverEnv";
import { makeRetryingNodeTransport } from "server/utils/retryingSentryTransport";
import { scrubIpAddress } from "server/utils/scrubIpAddress";

// Parsed first so a misconfigured environment stops the process before anything
// else loads
const { SETTINGS, APP_VERSION } = getServerEnv();

const getDsn = (): string | undefined => {
  switch (SETTINGS) {
    case "production":
      return "https://0278d6bfb3f04c70acf826ecbd86ae58@o1321706.ingest.sentry.io/6579204";
    case "staging":
      return "https://ab176c60aac24be8af2f6c790f1437ac@o1321706.ingest.sentry.io/6578390";
    case "development":
      return sentryConfig.get().enableSentryInDev
        ? "https://6f41ef28d9664c1a8c3e25f58cecacf7@o1321706.ingest.sentry.io/6579493"
        : undefined;
    default:
      return undefined;
  }
};

init({
  dsn: getDsn(),
  tracesSampleRate: sentryConfig.get().tracesSampleRate,
  environment: SETTINGS,
  // Set in the runner image to the git SHA, matching the release created in
  // deploy.yml so backend events are associated with it (undefined locally)
  release: APP_VERSION,
  maxValueLength: sentryConfig.get().maxValueLength,
  dataCollection: sentryDataCollection,
  // A captured non-Error has no stack of its own, and a synthetic one would group it by call
  // site. Error logs without an Error are captured as messages and rely on this too.
  attachStacktrace: false,
  beforeSend: scrubIpAddress,
  transport: makeRetryingNodeTransport,
});
