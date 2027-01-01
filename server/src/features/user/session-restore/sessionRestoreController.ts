import { Request, Response } from "express";
import {
  PostSessionRecoveryRequest,
  PostSessionRecoveryResponse,
} from "shared/types/api/login";
import { loginWithJwt } from "server/features/user/session-restore/sessionRestoreService";

export const postSessionRestore = async (
  req: Request<unknown, unknown, PostSessionRecoveryRequest>,
  res: Response<PostSessionRecoveryResponse>,
): Promise<Response> => {
  const { jwt } = req.body;

  const response = await loginWithJwt(jwt);
  return res.json(response);
};
