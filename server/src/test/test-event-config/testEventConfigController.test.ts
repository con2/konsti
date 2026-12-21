import { Server } from "node:http";
import request from "supertest";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiDevEndpoint } from "shared/constants/apiEndpoints";
import { TestEventConfigJson } from "shared/test-types/api/testEventConfig";
import { stubDeployedSettings } from "server/test/utils/stubDeployedSettings";
import { startTestServer, stopTestServer } from "server/test/utils/testServer";

const override: TestEventConfigJson = {
  enableTagDropdown: true,
  startTimesByParentIds: [["parent-id", "2027-07-30T12:00:00.000Z"]],
};

beforeEach(() => {
  vi.stubEnv("SETTINGS", "development");
});

afterEach(() => {
  // Start server with different process.env.SETTINGS
  vi.resetModules();
  vi.unstubAllEnvs();
});

const getStoredEventConfig = async (server: Server): Promise<unknown> => {
  const response = await request(server).get(ApiDevEndpoint.TEST_SETTINGS);
  return (response.body as { eventConfig: unknown }).eventConfig;
};

test("should return 404 on staging", async () => {
  stubDeployedSettings("staging");
  const { server } = await startTestServer(globalThis.__MONGO_URI__);

  try {
    const response = await request(server)
      .post(ApiDevEndpoint.TEST_EVENT_CONFIG)
      .send(override);
    expect(response.status).toEqual(404);
  } finally {
    await stopTestServer(server);
  }
});

test("should return the posted event config from the test settings", async () => {
  const { server } = await startTestServer(globalThis.__MONGO_URI__);

  try {
    const response = await request(server)
      .post(ApiDevEndpoint.TEST_EVENT_CONFIG)
      .send(override);
    expect(response.status).toEqual(200);
    expect(await getStoredEventConfig(server)).toEqual(override);
  } finally {
    await stopTestServer(server);
  }
});

test("should replace an earlier event config rather than add to it", async () => {
  const { server } = await startTestServer(globalThis.__MONGO_URI__);

  try {
    await request(server).post(ApiDevEndpoint.TEST_EVENT_CONFIG).send(override);
    await request(server)
      .post(ApiDevEndpoint.TEST_EVENT_CONFIG)
      .send({ phaseGap: 30 });
    expect(await getStoredEventConfig(server)).toEqual({ phaseGap: 30 });
  } finally {
    await stopTestServer(server);
  }
});

test.each([
  { case: "an unknown key", body: { enableTagDropdwon: true } },
  { case: "the event name", body: { eventName: "tracon" } },
  { case: "a malformed time", body: { eventStartTime: "tomorrow" } },
])("should return 422 for $case", async ({ body }) => {
  const { server } = await startTestServer(globalThis.__MONGO_URI__);

  try {
    const response = await request(server)
      .post(ApiDevEndpoint.TEST_EVENT_CONFIG)
      .send(body);
    expect(response.status).toEqual(422);
  } finally {
    await stopTestServer(server);
  }
});

test.each([ApiDevEndpoint.CLEAR_DB, ApiDevEndpoint.POPULATE_DB])(
  "should reset the event config on %s",
  async (endpoint) => {
    const { server } = await startTestServer(globalThis.__MONGO_URI__);

    try {
      await request(server)
        .post(ApiDevEndpoint.TEST_EVENT_CONFIG)
        .send(override);
      const response = await request(server).post(endpoint).send({});
      expect(response.status).toEqual(200);
      expect(await getStoredEventConfig(server)).toEqual({});
    } finally {
      await stopTestServer(server);
    }
  },
);
