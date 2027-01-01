import { Request, Response } from "express";
import { PostLoginRequest, PostLoginResponse } from "shared/types/api/login";
import { login } from "server/features/user/login/loginService";

export const postLogin = async (
  req: Request<unknown, unknown, PostLoginRequest>,
  res: Response<PostLoginResponse>,
): Promise<Response> => {
  const { username, password } = req.body;
  const response = await login(username, password);
  return res.json(response);
};
