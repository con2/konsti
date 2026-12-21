import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import { afterEach, beforeAll, beforeEach, vi } from "vitest";
import { eventConfig } from "shared/config/eventConfig";
import { EventName } from "shared/config/eventConfigTypes";
import { MongoDbError } from "shared/types/api/errors";
import { makeErrorResult } from "shared/utils/result";
import { serverConfig } from "server/config/serverConfig";
import { createSettings } from "server/features/settings/settingsRepository";
import { saveTestSettings } from "server/test/test-settings/testSettingsRepository";
import { setLatestServerStartTime } from "server/utils/cronInstance";
import { closeServer, startServer } from "server/utils/server";

export const cronTestTime = "2019-07-26T17:00:00.000Z";

export const databaseUnavailable = makeErrorResult(MongoDbError.UNKNOWN_ERROR);

// Runs each test against a fresh database with the clock frozen at the test time, and with this
// instance recorded as the latest started one so the cronjobs' instance check passes
export const useCronTestServer = (): void => {
  let server: Server;

  beforeAll(() => {
    vi.setSystemTime(cronTestTime);
  });

  beforeEach(async () => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...eventConfig.get(),
      eventName: EventName.TRACON,
      eventYear: "2024",
    });
    vi.spyOn(serverConfig, "get").mockReturnValue({
      ...serverConfig.get(),
      useLocalProgramFile: true,
      localKompassiFile: "program-ropecon-2025.json",
    });

    server = await startServer({
      dbConnString: globalThis.__MONGO_URI__,
      dbName: randomUUID(),
    });
    await createSettings();
    await saveTestSettings({ testTime: cronTestTime });
    await setLatestServerStartTime();
  });

  afterEach(async () => {
    vi.setSystemTime(cronTestTime);
    await closeServer(server);
  });
};
