import { Request, Response } from "express";
import {
  DeleteDirectSignupRequest,
  DeleteDirectSignupResponse,
  PostDirectSignupRequest,
  PostDirectSignupResponse,
} from "shared/types/api/myProgramItems";
import {
  removeDirectSignup,
  storeDirectSignup,
} from "server/features/direct-signup/directSignupService";
import { getAuthUserId } from "server/middleware/requireAuth";

export const postDirectSignup = async (
  req: Request<unknown, unknown, PostDirectSignupRequest>,
  res: Response<PostDirectSignupResponse>,
): Promise<Response> => {
  const response = await storeDirectSignup(req.body, getAuthUserId(req));
  return res.json(response);
};

export const deleteDirectSignup = async (
  req: Request<unknown, unknown, DeleteDirectSignupRequest>,
  res: Response<DeleteDirectSignupResponse>,
): Promise<Response> => {
  const response = await removeDirectSignup(req.body, getAuthUserId(req));
  return res.json(response);
};
