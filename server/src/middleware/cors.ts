import { NextFunction, Request, Response } from "express";
import { serverConfig } from "server/config/serverConfig";
import { logger } from "server/utils/logger";

export const allowCORS = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const allowedOrigins = serverConfig.get().allowedCorsOrigins;
  const origin = req.headers.origin;

  // Same origin, no preflight CORS request
  if (!origin) {
    next();
    return;
  }

  // Origin not allowed
  if (!allowedOrigins.includes(origin)) {
    logger.warn(`CORS: Request blocked from ${origin}`);
    res.sendStatus(403);
    return;
  }

  // Allowed origin
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.header("Access-Control-Allow-Methods", "GET,PUT,POST,DELETE,OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Baggage, Sentry-Trace",
  );

  next();
};
