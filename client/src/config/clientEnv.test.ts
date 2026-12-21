import { describe, expect, test } from "vitest";
import { parseEnv } from "shared/config/parseEnv";
import { ClientEnvSchema } from "client/config/clientEnv";

const validEnv = {
  SETTINGS: "production",
  API_SERVER_URL: "https://ropekonsti.fi",
  SHOW_TEST_VALUES: "false",
  DATA_UPDATE_INTERVAL: "60",
};

const parseClientEnv = (
  env: Record<string, string | undefined>,
): ReturnType<typeof ClientEnvSchema.parse> => {
  return parseEnv(ClientEnvSchema, env, "client");
};

describe("ClientEnvSchema", () => {
  test("accepts a complete env file", () => {
    expect(parseClientEnv(validEnv)).toEqual({
      ...validEnv,
      DATA_UPDATE_INTERVAL: 60,
    });
  });

  test.each([
    "SETTINGS",
    "API_SERVER_URL",
    "SHOW_TEST_VALUES",
    "DATA_UPDATE_INTERVAL",
  ])("requires %s", (name) => {
    expect(() => parseClientEnv({ ...validEnv, [name]: undefined })).toThrow(
      new RegExp(`at ${name}`),
    );
  });

  test("treats an empty APP_BUILD_TIME build-arg as unset", () => {
    expect(
      parseClientEnv({ ...validEnv, APP_BUILD_TIME: "" }).APP_BUILD_TIME,
    ).toBeUndefined();
  });

  test.each([
    ["SETTINGS", "dev"],
    ["API_SERVER_URL", "ropekonsti"],
    ["SHOW_TEST_VALUES", "yes"],
    ["DATA_UPDATE_INTERVAL", "0"],
    ["PORT_OFFSET", "-1"],
    ["APP_BUILD_TIME", "yesterday"],
  ])("rejects %s=%s", (name, value) => {
    expect(() => parseClientEnv({ ...validEnv, [name]: value })).toThrow(
      new RegExp(`at ${name}`),
    );
  });
});
