import { ApiEndpoint } from "shared/constants/apiEndpoints";
import { PostAssignmentResponse } from "shared/types/api/assignment";
import { api } from "client/utils/api";

export const postAssignment = async (
  assignmentTime: string,
): Promise<PostAssignmentResponse> => {
  const response = await api.post(ApiEndpoint.ASSIGNMENT, {
    assignmentTime,
  });
  return response.data;
};
