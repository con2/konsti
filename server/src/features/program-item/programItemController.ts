import { Request, Response } from "express";
import {
  GetProgramItemsResponse,
  PostUpdateProgramItemsResponse,
} from "shared/types/api/programItems";
import {
  fetchProgramItems,
  updateProgramItems,
} from "server/features/program-item/programItemService";
import { getAuthorizedUserGroup } from "server/utils/authHeader";

export const postUpdateProgramItems = async (
  _req: Request,
  res: Response<PostUpdateProgramItemsResponse>,
): Promise<Response> => {
  const response = await updateProgramItems();
  return res.json(response);
};

export const getProgramItems = async (
  req: Request,
  res: Response<GetProgramItemsResponse>,
): Promise<Response> => {
  const userGroup = getAuthorizedUserGroup(req.headers.authorization);
  const response = await fetchProgramItems(userGroup);
  return res.json(response);
};
