import { Request, Response } from "express";
import {
  DeleteLotterySignupRequest,
  DeleteLotterySignupResponse,
  PostLotterySignupRequest,
  PostLotterySignupResponse,
} from "shared/types/api/myProgramItems";
import {
  removeLotterySignup,
  storeLotterySignup,
} from "server/features/user/lottery-signup/lotterySignupService";
import { getAuthUserId } from "server/middleware/requireAuth";

export const postLotterySignup = async (
  req: Request<unknown, unknown, PostLotterySignupRequest>,
  res: Response<PostLotterySignupResponse>,
): Promise<Response> => {
  const response = await storeLotterySignup({
    programItemId: req.body.programItemId,
    priority: req.body.priority,
    userId: getAuthUserId(req),
  });

  return res.json(response);
};

export const deleteLotterySignup = async (
  req: Request<unknown, unknown, DeleteLotterySignupRequest>,
  res: Response<DeleteLotterySignupResponse>,
): Promise<Response> => {
  const response = await removeLotterySignup(
    req.body.lotterySignupProgramItemId,
    getAuthUserId(req),
  );
  return res.json(response);
};
