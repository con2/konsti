import { getIsolationScope, withIsolationScope } from "@sentry/node";
import type { NextFunction, Request, Response } from "express";
import { expect, test, vi } from "vitest";
import { UserGroup } from "shared/types/models/user";
import { requireAuth } from "server/middleware/requireAuth";
import { getJWT } from "server/utils/jwt";

test("should set the authenticated account as the Sentry user", () => {
  const userId = "8c1e2f4a-5b6d-4e7f-9a0b-1c2d3e4f5a6b";
  const request = {
    headers: {
      authorization: `Bearer ${getJWT(UserGroup.USER, { userId })}`,
    },
  } as Request;
  const next: NextFunction = vi.fn();

  withIsolationScope(() => {
    requireAuth(UserGroup.USER)(request, {} as Response, next);

    expect(getIsolationScope().getUser()).toEqual({ id: userId });
  });
  expect(next).toHaveBeenCalledOnce();
});
