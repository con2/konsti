import type { Breadcrumb } from "@sentry/react";
import {
  captureException,
  close,
  flush,
  getIsolationScope,
  init,
} from "@sentry/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { ApiEndpoint } from "shared/constants/apiEndpoints";
import {
  createRecordingTransport,
  fakeDsn,
} from "shared/tests/sentryTestHelpers";
import { api } from "client/utils/api";
import { getSentryOptions } from "client/utils/sentryOptions";

const respondWith = vi.fn<() => Response>();

// Stubbed before Sentry wraps fetch on its first init, so the breadcrumbs come from the real
// instrumentation
beforeAll(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn((): Promise<Response> => {
      return Promise.resolve(respondWith());
    }),
  );
});

afterEach(async () => {
  await close();
});

const recordBreadcrumbs = async (
  run: () => Promise<void>,
): Promise<Breadcrumb[]> => {
  const { transport, getCapturedEvents } = createRecordingTransport();
  init({ ...getSentryOptions(), dsn: fakeDsn, transport });
  // Breadcrumbs outlive a client, so an earlier test's would be counted too
  getIsolationScope().clearBreadcrumbs();
  await run();
  captureException(new Error("Test error"));
  await flush(2000);
  return getCapturedEvents()[0].breadcrumbs ?? [];
};

const fetchUrls = (breadcrumbs: Breadcrumb[]): unknown[] => {
  return breadcrumbs
    .filter((breadcrumb) => breadcrumb.category === "fetch")
    .map((breadcrumb): unknown => breadcrumb.data?.url);
};

test("should record a response whose body reports an error", async () => {
  respondWith.mockReturnValue(
    Response.json({ status: "error", errorId: "unknown", message: "" }),
  );

  const breadcrumbs = await recordBreadcrumbs(async () => {
    await api.get(ApiEndpoint.GROUP, { params: { groupCode: "secret" } });
  });

  const apiErrors = breadcrumbs.filter((breadcrumb) => {
    return breadcrumb.category === "api";
  });
  expect(apiErrors.map(({ message, data }) => ({ message, data }))).toEqual([
    { message: `GET ${ApiEndpoint.GROUP}`, data: { errorId: "unknown" } },
  ]);
});
