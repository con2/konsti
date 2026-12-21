import { z } from "zod";
/* eslint-disable @typescript-eslint/no-restricted-imports -- The client's Vite
   config loads this before aliases resolve, so it must stay relative */
import {
  settingsProfileError,
  settingsProfiles,
} from "../../../shared/config/parseEnv.ts";

/* eslint-enable @typescript-eslint/no-restricted-imports */

const digits = z.string().regex(/^\d+$/, "Expected a non-negative integer");

export const ClientEnvSchema = z.object({
  SETTINGS: z.enum(settingsProfiles, { error: settingsProfileError }),
  API_SERVER_URL: z.url(),
  SHOW_TEST_VALUES: z.enum(["true", "false"]),
  DATA_UPDATE_INTERVAL: z.coerce.number().int().positive(),
  PORT_OFFSET: digits.optional(),
  COVERAGE: z.enum(["true", "false"]).optional(),
  APP_BUILD_TIME: digits.optional(),
  APP_VERSION: z.string().optional(),
});
