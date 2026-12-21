import { describe, expect, test } from "vitest";
import { parseServerEnv } from "server/config/serverEnv";

const deployedSecrets = {
  CONN_STRING: "mongodb://db.example:27017",
  JWT_SECRET_KEY: "deployed secret",
  JWT_SECRET_KEY_ADMIN: "deployed admin secret",
  JWT_SECRET_KEY_HELP: "deployed help secret",
};

describe("parseServerEnv", () => {
  test("accepts an empty environment as a local run", () => {
    expect(parseServerEnv({})).toMatchObject({
      CONN_STRING: "mongodb://localhost:27017",
      PORT_OFFSET: 0,
      ONLY_CRONJOBS: false,
      LOG_LEVEL: "info",
      CORS_WHITELIST: [],
      KOMPASSI_BASE_URL: "https://kompassi.eu",
    });
  });

  test("requires SETTINGS in a production deployment", () => {
    expect(() => parseServerEnv({ NODE_ENV: "production" })).toThrow(
      /Required when NODE_ENV is production[\s\S]*at SETTINGS/,
    );
  });

  test.each(["dev", "prod"])(
    "rejects the unknown SETTINGS profile %s",
    (settings) => {
      expect(() => parseServerEnv({ SETTINGS: settings })).toThrow(
        /at SETTINGS/,
      );
    },
  );

  test.each([
    "CONN_STRING",
    "JWT_SECRET_KEY",
    "JWT_SECRET_KEY_ADMIN",
    "JWT_SECRET_KEY_HELP",
  ])("requires %s in a deployed profile", (name) => {
    const env = { SETTINGS: "staging", ...deployedSecrets, [name]: undefined };
    expect(() => parseServerEnv(env)).toThrow(
      new RegExp(String.raw`at ${name}\b`),
    );
  });

  test("treats an empty value as unset", () => {
    expect(() =>
      parseServerEnv({
        SETTINGS: "production",
        ...deployedSecrets,
        JWT_SECRET_KEY: "",
      }),
    ).toThrow(/at JWT_SECRET_KEY\b/);
  });

  test("does not print the value of an invalid variable", () => {
    expect(() =>
      parseServerEnv({
        SETTINGS: "production",
        ...deployedSecrets,
        CONN_STRING: "postgres://user:hunter2@db",
      }),
    ).not.toThrow(/hunter2/);
  });

  test.each([
    ["PORT", "abc"],
    ["PORT", "70000"],
    ["PORT_OFFSET", "-1"],
    ["LOG_LEVEL", "loud"],
    ["ONLY_CRONJOBS", "yes"],
    ["APP_BUILD_TIME", "yesterday"],
    ["KOMPASSI_BASE_URL", "kompassi"],
    ["CORS_WHITELIST", "https://ropekonsti.fi;not a url"],
  ])("rejects %s=%s", (name, value) => {
    expect(() => parseServerEnv({ [name]: value })).toThrow(
      new RegExp(`at ${name}`),
    );
  });

  test("splits CORS_WHITELIST on semicolons", () => {
    const env = parseServerEnv({
      CORS_WHITELIST: "https://ropekonsti.fi;https://www.ropekonsti.fi",
    });
    expect(env.CORS_WHITELIST).toEqual([
      "https://ropekonsti.fi",
      "https://www.ropekonsti.fi",
    ]);
  });

  test("reads ONLY_CRONJOBS as a boolean", () => {
    expect(parseServerEnv({ ONLY_CRONJOBS: "true" }).ONLY_CRONJOBS).toEqual(
      true,
    );
  });
});
