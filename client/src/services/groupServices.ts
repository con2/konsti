import { ApiEndpoint } from "shared/constants/apiEndpoints";
import {
  GetGroupResponse,
  PostCloseGroupRequest,
  PostCloseGroupResponse,
  PostCreateGroupResponse,
  PostJoinGroupRequest,
  PostJoinGroupResponse,
  PostLeaveGroupResponse,
} from "shared/types/api/groups";
import { api } from "client/utils/api";

export const postCreateGroup = async (): Promise<PostCreateGroupResponse> => {
  const response = await api.post(ApiEndpoint.GROUP);
  return response.data;
};

export const postJoinGroup = async (
  groupRequest: PostJoinGroupRequest,
): Promise<PostJoinGroupResponse> => {
  const response = await api.post(ApiEndpoint.JOIN_GROUP, groupRequest);
  return response.data;
};

export const postLeaveGroup = async (): Promise<PostLeaveGroupResponse> => {
  const response = await api.post(ApiEndpoint.LEAVE_GROUP);
  return response.data;
};

export const postCloseGroup = async (
  groupRequest: PostCloseGroupRequest,
): Promise<PostCloseGroupResponse> => {
  const response = await api.post(ApiEndpoint.CLOSE_GROUP, groupRequest);
  return response.data;
};

export const getGroup = async (
  groupCode: string,
): Promise<GetGroupResponse> => {
  const response = await api.get(ApiEndpoint.GROUP, {
    params: {
      groupCode,
    },
  });
  return response.data;
};
