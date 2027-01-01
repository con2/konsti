import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import request from "supertest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ApiEndpoint } from "shared/constants/apiEndpoints";
import { stubDeployedSettings } from "server/test/utils/stubDeployedSettings";
import { closeServer, startServer } from "server/utils/server";

// upgrade-insecure-requests rewrites every subresource URL to https. That is
// what the deployed profiles want and what a plain-http server must not send:
// WebKit applies the upgrade to loopback origins too (Chromium exempts them),
// so the whole bundle fails the TLS handshake and the page renders blank.

let server: Server | undefined;

// Returns the header rather than defaulting a missing one to "", which would
// let a CSP that disappeared entirely satisfy every negative assertion below
const getCspFor = async (
  settings: "production" | "staging" | "development" | "ci",
): Promise<string> => {
  if (settings === "production" || settings === "staging") {
    stubDeployedSettings(settings);
  } else {
    vi.stubEnv("SETTINGS", settings);
  }
  server = await startServer({
    dbConnString: globalThis.__MONGO_URI__,
    dbName: randomUUID(),
  });
  const response = await request(server).get(ApiEndpoint.HEALTH);
  expect(response.status).toEqual(200);

  const csp = response.headers["content-security-policy"]!;
  expect(csp).toBeDefined();
  return csp;
};

afterEach(async () => {
  if (server) {
    await closeServer(server);
    server = undefined;
  }
  vi.unstubAllEnvs();
});

describe("Content-Security-Policy", () => {
  test.each(["production", "staging"] as const)(
    "upgrades insecure requests in the TLS-served %s profile",
    async (settings) => {
      expect(await getCspFor(settings)).toContain("upgrade-insecure-requests");
    },
  );

  test.each(["development", "ci"] as const)(
    "does not upgrade insecure requests in the http-served %s profile",
    async (settings) => {
      expect(await getCspFor(settings)).not.toContain(
        "upgrade-insecure-requests",
      );
    },
  );

  test("always restricts connect-src", async () => {
    expect(await getCspFor("production")).toContain("connect-src");
  });
});
