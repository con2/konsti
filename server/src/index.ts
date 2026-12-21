import { Server } from "node:http";
import { flush } from "@sentry/node";
import { serverConfig } from "server/config/serverConfig";
import { getServerEnv } from "server/config/serverEnv";
import { EmailSender } from "server/features/notifications/email";
import { startCronJobs } from "server/utils/cron";
import { logger } from "server/utils/logger";
import { closeServer, startServer } from "server/utils/server";
import {
  createNotificationQueueService,
  setGlobalNotificationQueueService,
} from "./utils/notificationQueue";

const startApp = async (): Promise<void> => {
  const server = await startServer({
    dbConnString: serverConfig.get().dbConnString,
    port: serverConfig.get().port,
  });

  const enableCronjobs =
    serverConfig.get().onlyCronjobs ||
    serverConfig.get().cronjobsAndBackendSameInstance;

  if (enableCronjobs) {
    logger.info("Start enabled cronjobs");
    try {
      await startCronJobs();
    } catch (error) {
      logger.error(new Error("Error starting cronjobs", { cause: error }));
    }
  }
  if (!enableCronjobs) {
    logger.info("Cronjobs not started, set ONLY_CRONJOBS to enable cronjobs");
  }

  // Initialize notification queue
  try {
    const notificationQueueService = createNotificationQueueService(
      new EmailSender(),
      serverConfig.get().emailNotificationQueueWorkerCount,
    );
    setGlobalNotificationQueueService(notificationQueueService);
    logger.info("Email notification queue initialized");
  } catch (error) {
    logger.error(
      new Error("Failed to initialize notification queue!", { cause: error }),
    );
  }

  process.once("SIGINT", (signal: string) => {
    void handleShutdown(server, signal);
  });
  process.once("SIGTERM", (signal: string) => {
    void handleShutdown(server, signal);
  });
};

const handleShutdown = async (
  server: Server,
  signal: string,
): Promise<void> => {
  try {
    await closeServer(server, signal);
  } catch (error: unknown) {
    logger.error(new Error("Failed to close server", { cause: error }));
  }
};

const init = async (): Promise<void> => {
  const { NODE_ENV } = getServerEnv();
  if (NODE_ENV) {
    logger.info(`Node environment: ${NODE_ENV}`);
  } else {
    // eslint-disable-next-line no-restricted-syntax -- Server startup
    throw new TypeError("Node environment NODE_ENV missing");
  }

  try {
    await startApp();
  } catch (error: unknown) {
    logger.error(new Error("Failed to start app", { cause: error }));
    // Exits rather than setting the exit code, since an open DB connection or listener would
    // keep a server that failed to start alive. Flushing first sends the error to Sentry.
    await flush(5000);
    // eslint-disable-next-line unicorn/no-process-exit -- Server startup
    process.exit(1);
  }
};

await init();
