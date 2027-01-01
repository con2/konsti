import {
  ApiDevEndpoint,
  ApiEndpoint,
  AuthEndpoint,
} from "shared/constants/apiEndpoints";
import {
  PostAddSerialsRequest,
  PostAddSerialsResponse,
  PostEmailTestRequest,
  PostEmailTestResponse,
} from "shared/test-types/api/testData";
import {
  GetTestSettingsResponse,
  PostTestSettingsRequest,
  PostTestSettingsResponse,
} from "shared/test-types/api/testSettings";
import {
  PostAssignmentRequest,
  PostAssignmentResponse,
} from "shared/types/api/assignment";
import {
  PostEventLogIsSeenRequest,
  PostEventLogIsSeenResponse,
} from "shared/types/api/eventLog";
import {
  PostFavoriteRequest,
  PostFavoriteResponse,
} from "shared/types/api/favorite";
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
  KompassiRedirectResponse,
  PostKompassiLoginRedirectRequest,
  PostKompassiLoginRequest,
  PostKompassiLoginResponse,
  PostLoginRequest,
  PostLoginResponse,
  PostSessionRecoveryRequest,
  PostSessionRecoveryResponse,
  PostUpdateUserEmailAddressRequest,
  PostUpdateUserEmailAddressResponse,
  PostVerifyKompassiLoginRequest,
  PostVerifyKompassiLoginResponse,
} from "shared/types/api/login";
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
import {
  GetProgramItemsResponse,
  PostUpdateProgramItemsResponse,
} from "shared/types/api/programItems";
import { GetResultsResponse } from "shared/types/api/results";
import {
  DeleteSignupQuestionRequest,
  DeleteSignupQuestionResponse,
  GetSettingsResponse,
  PostSettingsRequest,
  PostSettingsResponse,
  PostSignupQuestionRequest,
  PostSignupQuestionResponse,
} from "shared/types/api/settings";
import {
  GetSignupMessagesResponse,
  GetUserBySerialRequest,
  GetUserBySerialResponse,
  GetUserResponse,
  PostUpdateUserPasswordRequest,
  PostUpdateUserPasswordResponse,
  PostUserRequest,
  PostUserResponse,
} from "shared/types/api/users";

// A GET request is sent as the query string, the others as the body

export interface PostEndpoints {
  [ApiEndpoint.USERS]: { request: PostUserRequest; response: PostUserResponse };
  [ApiEndpoint.PROGRAM_ITEMS]: {
    request: undefined;
    response: PostUpdateProgramItemsResponse;
  };
  [ApiEndpoint.LOGIN]: {
    request: PostLoginRequest;
    response: PostLoginResponse;
  };
  [ApiEndpoint.ASSIGNMENT]: {
    request: PostAssignmentRequest;
    response: PostAssignmentResponse;
  };
  [ApiEndpoint.LOTTERY_SIGNUP]: {
    request: PostLotterySignupRequest;
    response: PostLotterySignupResponse;
  };
  [ApiEndpoint.FAVORITE]: {
    request: PostFavoriteRequest;
    response: PostFavoriteResponse;
  };
  [ApiEndpoint.GROUP]: {
    request: undefined;
    response: PostCreateGroupResponse;
  };
  [ApiEndpoint.JOIN_GROUP]: {
    request: PostJoinGroupRequest;
    response: PostJoinGroupResponse;
  };
  [ApiEndpoint.LEAVE_GROUP]: {
    request: undefined;
    response: PostLeaveGroupResponse;
  };
  [ApiEndpoint.CLOSE_GROUP]: {
    request: PostCloseGroupRequest;
    response: PostCloseGroupResponse;
  };
  [ApiEndpoint.SETTINGS]: {
    request: PostSettingsRequest;
    response: PostSettingsResponse;
  };
  [ApiEndpoint.SIGNUP_QUESTION]: {
    request: PostSignupQuestionRequest;
    response: PostSignupQuestionResponse;
  };
  [ApiEndpoint.SESSION_RESTORE]: {
    request: PostSessionRecoveryRequest;
    response: PostSessionRecoveryResponse;
  };
  [ApiEndpoint.USERS_PASSWORD]: {
    request: PostUpdateUserPasswordRequest;
    response: PostUpdateUserPasswordResponse;
  };
  [ApiEndpoint.DIRECT_SIGNUP]: {
    request: PostDirectSignupRequest;
    response: PostDirectSignupResponse;
  };
  [ApiEndpoint.EMAIL_TEST]: {
    request: PostEmailTestRequest;
    response: PostEmailTestResponse;
  };
  [ApiEndpoint.EVENT_LOG_IS_SEEN]: {
    request: PostEventLogIsSeenRequest;
    response: PostEventLogIsSeenResponse;
  };
  [ApiEndpoint.VERIFY_KOMPASSI_LOGIN]: {
    request: PostVerifyKompassiLoginRequest;
    response: PostVerifyKompassiLoginResponse;
  };
  [ApiEndpoint.UPDATE_USER_EMAIL_ADDRESS]: {
    request: PostUpdateUserEmailAddressRequest;
    response: PostUpdateUserEmailAddressResponse;
  };
  [AuthEndpoint.KOMPASSI_LOGIN]: {
    request: PostKompassiLoginRedirectRequest;
    response: KompassiRedirectResponse;
  };
  [AuthEndpoint.KOMPASSI_LOGIN_CALLBACK]: {
    request: PostKompassiLoginRequest;
    response: PostKompassiLoginResponse;
  };
  [AuthEndpoint.KOMPASSI_LOGOUT]: {
    request: undefined;
    response: KompassiRedirectResponse;
  };
  [ApiDevEndpoint.TEST_SETTINGS]: {
    request: PostTestSettingsRequest;
    response: PostTestSettingsResponse;
  };
  [ApiDevEndpoint.ADD_SERIALS]: {
    request: PostAddSerialsRequest;
    response: PostAddSerialsResponse;
  };
}

export interface GetEndpoints {
  [ApiEndpoint.USERS]: { request: undefined; response: GetUserResponse };
  [ApiEndpoint.USERS_BY_SERIAL_OR_USERNAME]: {
    request: GetUserBySerialRequest;
    response: GetUserBySerialResponse;
  };
  [ApiEndpoint.PROGRAM_ITEMS]: {
    request: undefined;
    response: GetProgramItemsResponse;
  };
  [ApiEndpoint.GROUP]: { request: GetGroupRequest; response: GetGroupResponse };
  [ApiEndpoint.SETTINGS]: { request: undefined; response: GetSettingsResponse };
  [ApiEndpoint.RESULTS]: { request: undefined; response: GetResultsResponse };
  [ApiEndpoint.SIGNUP_MESSAGE]: {
    request: undefined;
    response: GetSignupMessagesResponse;
  };
  [ApiEndpoint.SENTRY_TEST]: { request: undefined; response: unknown };
  [ApiDevEndpoint.TEST_SETTINGS]: {
    request: undefined;
    response: GetTestSettingsResponse;
  };
}

export interface DeleteEndpoints {
  [ApiEndpoint.SIGNUP_QUESTION]: {
    request: DeleteSignupQuestionRequest;
    response: DeleteSignupQuestionResponse;
  };
  [ApiEndpoint.DIRECT_SIGNUP]: {
    request: DeleteDirectSignupRequest;
    response: DeleteDirectSignupResponse;
  };
  [ApiEndpoint.LOTTERY_SIGNUP]: {
    request: DeleteLotterySignupRequest;
    response: DeleteLotterySignupResponse;
  };
}
