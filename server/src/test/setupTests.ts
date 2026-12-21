import { EventEmitter } from "node:events";
import mongoose from "mongoose";
import { afterAll, beforeEach, vi } from "vitest";
import { eventConfig } from "shared/config/eventConfig";
import { RemoveLotterySignupsStrategy } from "shared/config/eventConfigTypes";
import { sentryConfig } from "shared/config/sentryConfig";
import { ProgramType } from "shared/types/models/programItem";
import { serverConfig } from "server/config/serverConfig";
import { mongoDbPort } from "server/test/globalSetup";

// Increase the max listeners limit to prevent MongoDB connection warnings during tests
EventEmitter.defaultMaxListeners = 30;

if (!serverConfig.get().enableLoggingInTests) {
  // Don't show logging in tests
  vi.doMock("server/utils/logger", () => {
    return {
      logger: {
        info: vi.fn().mockImplementation(() => null),
        debug: vi.fn().mockImplementation(() => null),
        warn: vi.fn().mockImplementation(() => null),
        error: vi.fn().mockImplementation(() => null),
      },
    };
  });
}

// Declared by the global test setup
Object.defineProperty(globalThis, "__MONGO_URI__", {
  value: `mongodb://127.0.0.1:${mongoDbPort}/`,
  writable: true,
  configurable: true,
});

// Every test connects to a database of its own, and each test file drops its own when done. A
// mongod left holding a full run's files took longer to stop on Windows than the in-memory
// server waits for, failing the run after every test had passed.
const testDatabaseNames = new Set<string>();
mongoose.connection.on("connected", () => {
  testDatabaseNames.add(mongoose.connection.name);
});
afterAll(async () => {
  if (testDatabaseNames.size === 0) {
    return;
  }
  const client = await mongoose.mongo.MongoClient.connect(
    globalThis.__MONGO_URI__,
  );
  try {
    await Promise.all(
      [...testDatabaseNames].map(async (name) => {
        await client.db(name).dropDatabase();
      }),
    );
  } finally {
    await client.close();
  }
});

const resetConfigs = (): void => {
  serverConfig.reset();
  sentryConfig.reset();
  eventConfig.reset();
  eventConfig.override({
    eventStartTime: "2023-07-28T12:00:00Z", // Fri 15:00 GMT+3
    directSignupAlwaysOpenIds: ["1234"],
    twoPhaseSignupProgramTypes: [ProgramType.TABLETOP_RPG, ProgramType.LARP],
    removeLotterySignupsStrategy: RemoveLotterySignupsStrategy.OVERLAP,
  });
};

// Once here so test files reading the event config while they are imported get the test
// values, and again before each test so no test's overrides reach the next one
resetConfigs();
beforeEach(resetConfigs);
