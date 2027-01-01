import { ApiEndpoint } from "shared/constants/apiEndpoints";
import {
  PostEmailTestRequest,
  PostEmailTestResponse,
} from "shared/test-types/api/testData";
import { EmailNotificationTrigger } from "shared/types/emailNotification";
import { api } from "client/utils/api";

export const getSentryTest = async (): Promise<void> => {
  await api.get(ApiEndpoint.SENTRY_TEST);
};

export const postEmailTest = async (
  email: string,
  notificationType: EmailNotificationTrigger,
  programId: string,
): Promise<PostEmailTestResponse> => {
  const response = await api.post<PostEmailTestResponse, PostEmailTestRequest>(
    ApiEndpoint.EMAIL_TEST,
    { email, notificationType, programId },
  );
  return response.data;
};
