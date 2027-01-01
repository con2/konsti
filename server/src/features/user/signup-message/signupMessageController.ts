import { Request, Response } from "express";
import { GetSignupMessagesResponse } from "shared/types/api/users";
import { fetchSignupMessages } from "server/features/user/signup-message/signupMessageService";

export const getSignupMessages = async (
  _req: Request,
  res: Response<GetSignupMessagesResponse>,
): Promise<Response> => {
  const response = await fetchSignupMessages();
  return res.json(response);
};
