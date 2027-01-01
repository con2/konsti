import { ApiEndpoint } from "shared/constants/apiEndpoints";
import {
  DeleteSignupQuestionResponse,
  GetSettingsResponse,
  PostSettingsRequest,
  PostSettingsResponse,
  PostSignupQuestionResponse,
} from "shared/types/api/settings";
import { SignupQuestion } from "shared/types/models/settings";
import { api } from "client/utils/api";

export const getSettings = async (): Promise<GetSettingsResponse> => {
  const response = await api.get(ApiEndpoint.SETTINGS);
  return response.data;
};

export const postSettings = async (
  settings: PostSettingsRequest,
): Promise<PostSettingsResponse> => {
  const response = await api.post(ApiEndpoint.SETTINGS, settings);
  return response.data;
};

export const postSignupQuestion = async (
  signupQuestion: SignupQuestion,
): Promise<PostSignupQuestionResponse> => {
  const response = await api.post(ApiEndpoint.SIGNUP_QUESTION, {
    signupQuestion,
  });
  return response.data;
};

export const deleteSignupQuestion = async (
  programItemId: string,
): Promise<DeleteSignupQuestionResponse> => {
  const response = await api.delete(ApiEndpoint.SIGNUP_QUESTION, {
    data: { programItemId },
  });
  return response.data;
};
