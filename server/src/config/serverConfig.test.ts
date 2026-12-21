import { describe, expect, test } from "vitest";
import { combineConfig } from "server/config/serverConfig";
import { parseServerEnv } from "server/config/serverEnv";

const deployedSecrets = {
  CONN_STRING: "mongodb://db.example:27017",
  JWT_SECRET_KEY: "deployed secret",
  JWT_SECRET_KEY_ADMIN: "deployed admin secret",
  JWT_SECRET_KEY_HELP: "deployed help secret",
};

describe("combineConfig", () => {
  test("uses the deployed JWT secrets in a production deployment", () => {
    const config = combineConfig(
      parseServerEnv({
        NODE_ENV: "production",
        SETTINGS: "production",
        ...deployedSecrets,
      }),
    );
    expect(config.jwtSecretKey).toEqual("deployed secret");
  });

  test("allows an intentionally deployed development environment", () => {
    const config = combineConfig(
      parseServerEnv({ NODE_ENV: "production", SETTINGS: "development" }),
    );
    expect(config.jwtSecretKey).toEqual("secret");
  });

  test("allows development secrets when not a production deployment", () => {
    const config = combineConfig(parseServerEnv({ NODE_ENV: "test" }));
    expect(config.jwtSecretKey).toEqual("secret");
  });

  test("allows only the whitelisted CORS origins in a production deployment", () => {
    const config = combineConfig(
      parseServerEnv({
        SETTINGS: "production",
        CORS_WHITELIST: "https://ropekonsti.fi",
        ...deployedSecrets,
      }),
    );
    expect(config.allowedCorsOrigins).toEqual(["https://ropekonsti.fi"]);
  });

  test("adds the local origins of the shifted ports to the whitelist in development", () => {
    const config = combineConfig(
      parseServerEnv({
        SETTINGS: "development",
        PORT_OFFSET: "3",
        CORS_WHITELIST: "http://konsti.localhost",
      }),
    );
    expect(config.allowedCorsOrigins).toEqual([
      "http://konsti.localhost",
      "http://localhost:8003",
      "http://localhost:5003",
      "http://127.0.0.1:8003",
      "http://127.0.0.1:5003",
    ]);
  });

  test("uses a per-instance database name with a port offset", () => {
    const config = combineConfig(parseServerEnv({ PORT_OFFSET: "3" }));
    expect(config.dbName).toEqual("konsti-3");
  });

  test("prefers an explicit PORT over the port offset", () => {
    const config = combineConfig(
      parseServerEnv({ PORT: "6000", PORT_OFFSET: "3" }),
    );
    expect(config.port).toEqual(6000);
  });
});
