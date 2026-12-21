import { z } from "zod";
import { parseEnv, settingsProfileError } from "shared/config/parseEnv";

const booleanString = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

// Winston's default npm levels
const logLevels = [
  "error",
  "warn",
  "info",
  "http",
  "verbose",
  "debug",
  "silly",
] as const;

const mongoConnString = z
  .string()
  .regex(/^mongodb(\+srv)?:\/\//, "Expected a mongodb:// connection string");

const commonEnv = {
  NODE_ENV: z.enum(["development", "production", "test"]).optional(),
  PORT: z.coerce.number().int().min(1).max(65535).optional(),
  PORT_OFFSET: z.coerce.number().int().min(0).default(0),
  ONLY_CRONJOBS: booleanString.default(false),
  LOG_LEVEL: z.enum(logLevels).default("info"),
  CORS_WHITELIST: z
    .string()
    .transform((value) => value.split(";").filter(Boolean))
    .pipe(z.array(z.url()))
    .default([]),
  KOMPASSI_BASE_URL: z.url().default("https://kompassi.eu"),
  // Optional even when deployed: the login provider is a database setting, so
  // startup can't tell whether Kompassi login is in use
  KOMPASSI_CLIENT_ID: z.string().default(""),
  KOMPASSI_CLIENT_SECRET: z.string().default(""),
  APP_VERSION: z.string().optional(),
  APP_BUILD_TIME: z
    .string()
    .regex(/^\d+$/, "Expected epoch seconds")
    .optional(),
};

const DeployedServerEnvSchema = z.object({
  ...commonEnv,
  SETTINGS: z.enum(["production", "staging"]),
  CONN_STRING: mongoConnString,
  JWT_SECRET_KEY: z.string(),
  JWT_SECRET_KEY_ADMIN: z.string(),
  JWT_SECRET_KEY_HELP: z.string(),
});

const LocalServerEnvSchema = z
  .object({
    ...commonEnv,
    SETTINGS: z
      .enum(["development", "ci"], { error: settingsProfileError })
      .optional(),
    CONN_STRING: mongoConnString.default("mongodb://localhost:27017"),
    DB_NAME: z.string().optional(),
  })
  // Deployed pods always run with NODE_ENV=production, and a pod without
  // SETTINGS must not fall back to the development profile's public JWT secrets
  .refine(
    (env) => env.NODE_ENV !== "production" || env.SETTINGS !== undefined,
    {
      path: ["SETTINGS"],
      error: `Required when NODE_ENV is production. ${settingsProfileError}`,
    },
  );

export type ServerEnv =
  | z.output<typeof DeployedServerEnvSchema>
  | z.output<typeof LocalServerEnvSchema>;

const isDeployedProfile = (settings: string | undefined): boolean => {
  return settings === "production" || settings === "staging";
};

export const parseServerEnv = (
  env: Record<string, string | undefined>,
): ServerEnv => {
  return isDeployedProfile(env.SETTINGS)
    ? parseEnv(
        DeployedServerEnvSchema,
        env,
        `server (SETTINGS=${env.SETTINGS})`,
      )
    : parseEnv(LocalServerEnvSchema, env, "server");
};

// Parsed on every call rather than cached, so a test stubbing a variable sees
// it on its next read the same way the code reading it does
export const getServerEnv = (): ServerEnv => {
  return parseServerEnv(process.env);
};
