import { Request, Response } from "express";
import { TestEventConfig } from "shared/test-types/api/testEventConfig";
import { getServerEnv } from "server/config/serverEnv";
import { setTestEventConfig } from "server/test/test-event-config/testEventConfig";

export const postTestEventConfig = (
  req: Request<unknown, unknown, TestEventConfig>,
  res: Response,
): Response => {
  if (getServerEnv().NODE_ENV === "production") {
    // eslint-disable-next-line no-restricted-syntax -- Test endpoint
    throw new Error("Overriding the event config not allowed in production");
  }

  setTestEventConfig(req.body);
  return res.sendStatus(200);
};
