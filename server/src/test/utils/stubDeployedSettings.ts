import { vi } from "vitest";

// A deployed profile refuses to start without its database and JWT secrets
export const stubDeployedSettings = (
  settings: "production" | "staging",
): void => {
  vi.stubEnv("SETTINGS", settings);
  vi.stubEnv("CONN_STRING", "mongodb://localhost:27017");
  vi.stubEnv("JWT_SECRET_KEY", "test secret");
  vi.stubEnv("JWT_SECRET_KEY_ADMIN", "test admin secret");
  vi.stubEnv("JWT_SECRET_KEY_HELP", "test help secret");
};
