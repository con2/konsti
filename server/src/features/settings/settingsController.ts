import { Request, Response } from "express";
import {
  DeleteSignupQuestionRequest,
  DeleteSignupQuestionResponse,
  GetSettingsResponse,
  PostSettingsRequest,
  PostSettingsResponse,
  PostSignupQuestionRequest,
  PostSignupQuestionResponse,
} from "shared/types/api/settings";
import {
  fetchSettings,
  removeSignupQuestion,
  storeSignupQuestion,
  updateSettings,
} from "server/features/settings/settingsService";

export const getSettings = async (
  _req: Request,
  res: Response<GetSettingsResponse>,
): Promise<Response> => {
  const response = await fetchSettings();
  return res.json(response);
};

export const postSignupQuestion = async (
  req: Request<unknown, unknown, PostSignupQuestionRequest>,
  res: Response<PostSignupQuestionResponse>,
): Promise<Response> => {
  const { signupQuestion } = req.body;

  const response = await storeSignupQuestion(signupQuestion);
  return res.json(response);
};

export const deleteSignupQuestion = async (
  req: Request<unknown, unknown, DeleteSignupQuestionRequest>,
  res: Response<DeleteSignupQuestionResponse>,
): Promise<Response> => {
  const { programItemId } = req.body;

  const response = await removeSignupQuestion(programItemId);
  return res.json(response);
};

export const postSettings = async (
  req: Request<unknown, unknown, PostSettingsRequest>,
  res: Response<PostSettingsResponse>,
): Promise<Response> => {
  const response = await updateSettings(req.body);
  return res.json(response);
};
