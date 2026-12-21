import {
  DeleteSignupQuestionResponse,
  GetSettingsResponse,
  PostSettingsRequest,
  PostSettingsResponse,
  PostSignupQuestionResponse,
} from "shared/types/api/settings";
import { SignupQuestion } from "shared/types/models/settings";
import { getServerEnv } from "server/config/serverEnv";
import {
  delSignupQuestion,
  findOrCreateSettings,
  saveSettings,
  saveSignupQuestion,
} from "server/features/settings/settingsRepository";

export const fetchSettings = async (): Promise<GetSettingsResponse> => {
  const findSettingsResult = await findOrCreateSettings();
  if (!findSettingsResult.ok) {
    return {
      message: "Getting settings failed",
      status: "error",
      errorId: "unknown",
    };
  }

  const settings = findSettingsResult.value;

  return {
    message: "Getting settings success",
    status: "success",
    // The API and the client bundle ship in the same image, so this matches
    // the time baked into the served frontend, and a later one means the
    // polling client predates the running deployment
    appBuildTime: getServerEnv().APP_BUILD_TIME ?? "",
    appOpen: settings.appOpen,
    adminMessageFi: settings.adminMessageFi,
    adminMessageEn: settings.adminMessageEn,
    signupQuestions: settings.signupQuestions,
    signupStrategy: settings.signupStrategy,
    loginProvider: settings.loginProvider,
    emailNotificationTrigger: settings.emailNotificationTrigger,
  };
};

export const storeSignupQuestion = async (
  signupQuestionData: SignupQuestion,
): Promise<PostSignupQuestionResponse> => {
  const saveSignupQuestionResult = await saveSignupQuestion(signupQuestionData);
  if (!saveSignupQuestionResult.ok) {
    return {
      message: "saveSignupQuestion failure",
      status: "error",
      errorId: "unknown",
    };
  }

  return {
    message: "saveSignupQuestion success",
    status: "success",
    signupQuestions: saveSignupQuestionResult.value.signupQuestions,
  };
};

export const removeSignupQuestion = async (
  programItemId: string,
): Promise<DeleteSignupQuestionResponse> => {
  const delSignupQuestionResult = await delSignupQuestion(programItemId);
  if (!delSignupQuestionResult.ok) {
    return {
      message: "delSignupQuestion failure",
      status: "error",
      errorId: "unknown",
    };
  }

  return {
    message: "delSignupQuestion success",
    status: "success",
    signupQuestions: delSignupQuestionResult.value.signupQuestions,
  };
};

export const updateSettings = async (
  settings: PostSettingsRequest,
): Promise<PostSettingsResponse> => {
  const saveSettingsResult = await saveSettings(settings);
  if (!saveSettingsResult.ok) {
    return {
      message: "Update settings failure",
      status: "error",
      errorId: "unknown",
    };
  }

  return {
    message: "Update settings success",
    status: "success",
    settings: saveSettingsResult.value,
  };
};
