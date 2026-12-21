import request from "supertest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ApiDevEndpoint } from "shared/constants/apiEndpoints";
import { stubDeployedSettings } from "server/test/utils/stubDeployedSettings";
import { startTestServer, stopTestServer } from "server/test/utils/testServer";

afterEach(() => {
  // Start server with different process.env.SETTINGS
  vi.resetModules();
  vi.unstubAllEnvs();
});

describe(`POST ${ApiDevEndpoint.POPULATE_DB}`, () => {
  test("should return 404 on production", async () => {
    stubDeployedSettings("production");
    const { server } = await startTestServer(globalThis.__MONGO_URI__);

    try {
      const response = await request(server).post(ApiDevEndpoint.POPULATE_DB);
      expect(response.status).toEqual(404);
    } finally {
      await stopTestServer(server);
    }
  });
});

describe(`POST ${ApiDevEndpoint.CLEAR_DB}`, () => {
  test("should return 404 on production", async () => {
    stubDeployedSettings("production");
    const { server } = await startTestServer(globalThis.__MONGO_URI__);

    try {
      const response = await request(server).post(ApiDevEndpoint.CLEAR_DB);
      expect(response.status).toEqual(404);
    } finally {
      await stopTestServer(server);
    }
  });
});

describe(`POST ${ApiDevEndpoint.ADD_PROGRAM_ITEMS}`, () => {
  test("should return 404 on production", async () => {
    stubDeployedSettings("production");
    const { server } = await startTestServer(globalThis.__MONGO_URI__);

    try {
      const response = await request(server).post(
        ApiDevEndpoint.ADD_PROGRAM_ITEMS,
      );
      expect(response.status).toEqual(404);
    } finally {
      await stopTestServer(server);
    }
  });
});

describe(`POST ${ApiDevEndpoint.ADD_SERIALS}`, () => {
  test("should return 404 on production", async () => {
    stubDeployedSettings("production");
    const { server } = await startTestServer(globalThis.__MONGO_URI__);

    try {
      const response = await request(server).post(ApiDevEndpoint.ADD_SERIALS);
      expect(response.status).toEqual(404);
    } finally {
      await stopTestServer(server);
    }
  });

  test("should generate requested number of serials on staging", async () => {
    // Match the real staging pod: k8s deployments always run with
    // NODE_ENV=production and only SETTINGS distinguishes staging
    vi.stubEnv("NODE_ENV", "production");
    stubDeployedSettings("staging");
    const { server } = await startTestServer(globalThis.__MONGO_URI__);

    try {
      const response = await request(server)
        .post(ApiDevEndpoint.ADD_SERIALS)
        .send({ count: 2 });
      expect(response.status).toEqual(200);

      const body = response.body as { status: string; serials: string[] };
      expect(body.status).toEqual("success");
      expect(body.serials).toHaveLength(2);
    } finally {
      await stopTestServer(server);
    }
  });
});
