import { once } from "node:events";
import http, { Server, ServerResponse } from "node:http";
import path from "node:path";
import { flush } from "@sentry/node";
import express, { NextFunction, Request, Response } from "express";
import expressStaticGzip from "express-static-gzip";
import helmet from "helmet";
import { apiRoutes } from "server/api/apiRoutes";
import { healthRoutes } from "server/api/healthRoutes";
import { sentryRoutes } from "server/api/sentryRoutes";
import { serverConfig } from "server/config/serverConfig";
import { getServerEnv } from "server/config/serverEnv";
import { db } from "server/db/mongodb";
import { allowCORS } from "server/middleware/cors";
import { wwwRedirect } from "server/middleware/wwwRedirect";
import { waitForAssignmentTick } from "server/utils/cronAssignment";
import { stopCronJobs } from "server/utils/cronInstance";
import { logger } from "server/utils/logger";

interface StartServerParams {
  dbConnString: string;
  port?: number;
  dbName?: string;
  // Overridable so a test can serve a directory of its own instead of the
  // build output, which other suites running in parallel also read
  staticFilesPath?: string;
}
export const startServer = async ({
  dbConnString,
  port,
  dbName,
  staticFilesPath,
}: StartServerParams): Promise<Server> => {
  await db.connectToDb(dbConnString, dbName);

  const app = express();

  // Trust one hop of reverse proxy (k8s ingress / load balancer) so req.ip reads
  // X-Forwarded-For instead of the proxy's address. Harmless in dev.
  app.set("trust proxy", 1);

  const cspConnectSrc = [
    "'self'",
    "*.sentry.io",
    ...serverConfig.get().allowedCorsOrigins,
  ];

  // Only the deployed profiles sit behind a TLS ingress. Everywhere else the
  // app is served over plain http, and upgrading subresource requests there
  // breaks the page outright: WebKit applies the upgrade to loopback origins
  // too (Chromium exempts them), so every chunk fails the TLS handshake and
  // nothing renders.
  const { NODE_ENV, SETTINGS, PORT } = getServerEnv();
  const servedOverTls = SETTINGS === "production" || SETTINGS === "staging";

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          "connect-src": cspConnectSrc,
          ...(!servedOverTls && {
            upgradeInsecureRequests: null,
          }),
        },
      },
    }),
  );

  if (NODE_ENV === "development") {
    // Kompassi mock service requires content type application/x-www-form-urlencoded
    app.use(express.urlencoded({ extended: true }));
  }

  // A cronjob-only instance serves no client traffic, but is still probed
  const serveIndexAndApi =
    !serverConfig.get().onlyCronjobs ||
    serverConfig.get().cronjobsAndBackendSameInstance;

  app.use(healthRoutes);

  if (serveIndexAndApi) {
    // Accepts raw body, so it has to be mounted before the JSON parser below
    app.use(sentryRoutes);
  }

  // Every request body is parsed as JSON, whatever content type it declares
  app.use(express.json({ limit: "1000kb", type: "*/*" }));

  // The parser rejects a body the client got wrong (malformed JSON, too large,
  // an unsupported charset) with a 4xx error, so it is not a server error
  app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    if (
      "status" in err &&
      typeof err.status === "number" &&
      err.status >= 400 &&
      err.status < 500
    ) {
      const ip = req.ip?.replace(/^::ffff:/, "") ?? "-";
      logger.warn(
        `Invalid request: ${req.method} ${req.originalUrl} ip=${ip}: ${err.message}`,
      );
      return res.sendStatus(err.status);
    }
    next(err);
  });

  app.use(wwwRedirect);

  if (serveIndexAndApi) {
    app.use("/api", allowCORS);
    app.use("/auth", allowCORS);
    app.use(apiRoutes);
  }

  const staticPath =
    staticFilesPath ?? path.join(import.meta.dirname, "../../", "front");

  // The bundler emits every file it builds into assets/ with a content hash
  // in the name, while static files are copied from the client's public
  // directory to the served root. A path under assets/ is therefore exactly
  // the set of files whose name changes with their content, which is what
  // makes them safe to cache forever. Deciding by directory rather than by
  // the shape of the filename matters because names alone are ambiguous:
  // an ordinary hyphenated name (service-worker-registration.js) is
  // indistinguishable from a hashed one. Everything else revalidates,
  // index.html above all - it decides which hashed files are requested.
  // Split on both separators because the path comes from the serving
  // library and may use either style.
  const setStaticCacheHeaders = (
    res: ServerResponse,
    filePath: string,
  ): void => {
    // Relative to the served root: the absolute path can carry an "assets"
    // directory of its own above it, which would cache index.html forever
    const isBundledAsset = path
      .relative(staticPath, filePath)
      .split(/[\\/]/)
      .includes("assets");
    res.setHeader(
      "Cache-Control",
      isBundledAsset ? "public, max-age=31536000, immutable" : "no-cache",
    );
  };

  if (serveIndexAndApi) {
    if (serverConfig.get().bundleCompression) {
      app.use(
        expressStaticGzip(staticPath, {
          enableBrotli: true,
          orderPreference: ["br", "gz"],
          serveStatic: {
            acceptRanges: false,
            setHeaders: setStaticCacheHeaders,
          },
        }),
      );
    } else {
      app.use(
        express.static(staticPath, {
          acceptRanges: false,
          setHeaders: setStaticCacheHeaders,
        }),
      );
    }
  }

  app.get("/*splat", (req: Request, res: Response) => {
    // A dotted path segment is a file request the static middleware already
    // failed to match, so the file doesn't exist. App routes never contain dots.
    const looksLikeFile = req.path
      .split("/")
      .some((segment) => segment.includes("."));

    if (
      req.originalUrl.includes("/api/") ||
      looksLikeFile ||
      !serveIndexAndApi
    ) {
      res.sendStatus(404);
      return;
    }

    // Sent relative to a root: given an absolute path, send applies its
    // dotfile check to every segment, so a checkout under a dot-directory
    // (such as a worktree) would 404 every app route
    res.sendFile("index.html", {
      root: staticPath,
      headers: { "Cache-Control": "no-cache" },
    });
  });

  app.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
    // Once headers are sent the default Express handler is the only thing that can still
    // close the connection and fail the request, e.g. after an error mid-stream
    if (res.headersSent) {
      logger.error(new Error("Error after headers sent", { cause: err }));
      next(err);
      return;
    }
    logger.error(err);
    return res.sendStatus(500);
  });

  const server = http.createServer(app);

  const runningServer = server.listen(port ?? PORT);

  try {
    await once(runningServer, "listening");
  } catch (error) {
    logger.warn("Starting server failed, shutting down...");
    await closeServer(server);
    // eslint-disable-next-line no-restricted-syntax -- Server startup
    throw error;
  }

  const address = runningServer.address();
  if (!address || typeof address === "string") {
    // eslint-disable-next-line no-restricted-syntax -- Server startup
    throw new Error("Unable to get address");
  }

  logger.info(`Express: Server started on port ${address.port}`);

  return runningServer;
};

export const closeServer = async (
  server: Server,
  signal?: string,
): Promise<void> => {
  logger.info(`Received signal to terminate${signal ? `: ${signal}` : ""}`);

  const enableCronjobs =
    serverConfig.get().onlyCronjobs ||
    serverConfig.get().cronjobsAndBackendSameInstance;

  if (enableCronjobs) {
    stopCronJobs();
    await waitForAssignmentTick();
  }
  server.close();
  logger.info("Server closed");

  try {
    await db.gracefulExit();
  } catch (error) {
    logger.error(new Error("Failed to close DB connection", { cause: error }));
  }

  // Send buffered Sentry events before the process exits. The timeout leaves
  // room for the transport's short first retry; an event already in the long
  // second retry is abandoned rather than risking the k8s termination grace
  // period. No-op when Sentry is not initialized (tests, local dev).
  await flush(5000);

  logger.info("Shutdown completed, bye");
};
