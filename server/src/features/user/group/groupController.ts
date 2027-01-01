import { Request, Response } from "express";
import {
  GetGroupRequest,
  GetGroupResponse,
  PostCloseGroupRequest,
  PostCloseGroupResponse,
  PostCreateGroupResponse,
  PostJoinGroupRequest,
  PostJoinGroupResponse,
  PostLeaveGroupResponse,
} from "shared/types/api/groups";
import {
  closeGroup,
  createGroup,
  fetchGroup,
  joinGroup,
  leaveGroup,
} from "server/features/user/group/groupService";
import { getAuthUserId } from "server/middleware/requireAuth";

export const postCreateGroup = async (
  req: Request,
  res: Response<PostCreateGroupResponse>,
): Promise<Response> => {
  const response = await createGroup(getAuthUserId(req));
  return res.json(response);
};

export const postJoinGroup = async (
  req: Request<unknown, unknown, PostJoinGroupRequest>,
  res: Response<PostJoinGroupResponse>,
): Promise<Response> => {
  const { groupCode } = req.body;
  const response = await joinGroup(getAuthUserId(req), groupCode);
  return res.json(response);
};

export const postLeaveGroup = async (
  req: Request,
  res: Response<PostLeaveGroupResponse>,
): Promise<Response> => {
  const response = await leaveGroup(getAuthUserId(req));
  return res.json(response);
};

export const postCloseGroup = async (
  req: Request<unknown, unknown, PostCloseGroupRequest>,
  res: Response<PostCloseGroupResponse>,
): Promise<Response> => {
  const { groupCode } = req.body;
  const response = await closeGroup(groupCode, getAuthUserId(req));
  return res.json(response);
};

export const getGroup = async (
  req: Request<unknown, unknown, unknown, GetGroupRequest>,
  res: Response<GetGroupResponse>,
): Promise<Response> => {
  const { groupCode } = req.query;
  const response = await fetchGroup(groupCode, getAuthUserId(req));
  return res.json(response);
};
