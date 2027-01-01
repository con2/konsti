import { afterEach, expect, test, vi } from "vitest";
import { PostEmailTestResponse } from "shared/test-types/api/testData";
import { EmailNotificationTrigger } from "shared/types/emailNotification";
import { postEmailTest } from "client/views/admin/adminService";

afterEach(() => {
  vi.unstubAllGlobals();
});

const respondWith = (body: PostEmailTestResponse, status: number): void => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json(body, { status }))),
  );
};

const sendTestEmail = async (): Promise<PostEmailTestResponse> => {
  return await postEmailTest(
    "test@example.com",
    EmailNotificationTrigger.ACCEPTED,
    "test-program-item",
  );
};

test("should return an error when the test email was not sent", async () => {
  respondWith(
    { status: "error", errorId: "unknown", message: "Failed to send" },
    500,
  );

  const response = await sendTestEmail();
  expect(response.status).toEqual("error");
});

test("should return success when the test email was sent", async () => {
  respondWith({ status: "success", message: "Sent" }, 200);

  const response = await sendTestEmail();
  expect(response.status).toEqual("success");
});
