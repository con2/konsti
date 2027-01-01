import { ApiEndpoint } from "shared/constants/apiEndpoints";
import {
  DeleteDirectSignupRequest,
  DeleteDirectSignupResponse,
  DeleteLotterySignupRequest,
  DeleteLotterySignupResponse,
  PostDirectSignupRequest,
  PostDirectSignupResponse,
  PostLotterySignupRequest,
  PostLotterySignupResponse,
} from "shared/types/api/myProgramItems";
import { api } from "client/utils/api";

export const postLotterySignup = async (
  requestData: PostLotterySignupRequest,
): Promise<PostLotterySignupResponse> => {
  const response = await api.post(ApiEndpoint.LOTTERY_SIGNUP, requestData);
  return response.data;
};

export const deleteLotterySignup = async (
  requestData: DeleteLotterySignupRequest,
): Promise<DeleteLotterySignupResponse> => {
  const response = await api.delete(ApiEndpoint.LOTTERY_SIGNUP, {
    data: requestData,
  });
  return response.data;
};

export const postDirectSignup = async (
  requestData: PostDirectSignupRequest,
): Promise<PostDirectSignupResponse> => {
  const response = await api.post(ApiEndpoint.DIRECT_SIGNUP, requestData);
  return response.data;
};

export const deleteDirectSignup = async (
  requestData: DeleteDirectSignupRequest,
): Promise<DeleteDirectSignupResponse> => {
  const response = await api.delete(ApiEndpoint.DIRECT_SIGNUP, {
    data: requestData,
  });
  return response.data;
};
