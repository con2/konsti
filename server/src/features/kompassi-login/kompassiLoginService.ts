import { AuthEndpoint } from "shared/constants/apiEndpoints";
import { EMAIL_REGEX } from "shared/constants/validation";
import { KompassiLoginError, MongoDbError } from "shared/types/api/errors";
import {
  PostKompassiLoginResponse,
  PostUpdateUserEmailAddressResponse,
  PostVerifyKompassiLoginResponse,
} from "shared/types/api/login";
import { User, UserGroup } from "shared/types/models/user";
import {
  Result,
  makeErrorResult,
  makeSuccessResult,
} from "shared/utils/result";
import { getServerEnv } from "server/config/serverEnv";
import {
  KompassiTokenErrorSchema,
  KompassiTokens,
  KompassiTokensSchema,
  KompassiUserinfo,
  KompassiUserinfoSchema,
} from "server/features/kompassi-login/KompassiLoginTypes";
import {
  addKompassiIdSuffix,
  deriveKonstiUsername,
  redactTokenValues,
} from "server/features/kompassi-login/kompassiLoginUtils";
import {
  findUser,
  findUserByKompassiId,
  findUserByUserId,
  saveUser,
  updateUserEmailAddress,
  updateUserKompassiLoginStatus,
} from "server/features/user/userRepository";
import { createSerial } from "server/features/user/userUtils";
import { getJWT } from "server/utils/jwt";
import { logger } from "server/utils/logger";

export const getBaseUrl = (): string => {
  const { SETTINGS, KOMPASSI_BASE_URL, PORT_OFFSET } = getServerEnv();
  const baseUrl =
    SETTINGS === "ci" ? "http://localhost:5000" : KOMPASSI_BASE_URL;
  // The e2e Kompassi mock is served by this same backend on the default port
  // 5000. When PORT_OFFSET runs an instance on a shifted port, follow it so the
  // instance hits its own mock instead of another instance's port 5000. Real
  // Kompassi URLs (dev.kompassi.eu etc.) are left untouched.
  if (PORT_OFFSET > 0 && baseUrl === "http://localhost:5000") {
    return `http://localhost:${5000 + PORT_OFFSET}`;
  }
  return baseUrl;
};

export const clientId = getServerEnv().KOMPASSI_CLIENT_ID;
const clientSecret = getServerEnv().KOMPASSI_CLIENT_SECRET;
const accessGroups = new Set(["users"]);

const getKompassiTokens = async (
  code: string,
  origin: string,
): Promise<Result<KompassiTokens, KompassiLoginError>> => {
  const params = new URLSearchParams({
    code,
    grant_type: "authorization_code",
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: `${origin}${AuthEndpoint.KOMPASSI_LOGIN_CALLBACK}`,
  });
  const body = params.toString();
  // The trailing slash matters - Django redirects a slash-less POST, which
  // would downgrade it to a GET
  const url = `${getBaseUrl()}/oidc/token/`;
  const headers = {
    accept: "application/json",
    "content-type": "application/x-www-form-urlencoded",
  };

  try {
    const response = await fetch(url, { method: "POST", headers, body });
    const responseData = await response.json();
    const result = KompassiTokensSchema.safeParse(responseData);
    if (!result.success) {
      const errorResult = KompassiTokenErrorSchema.safeParse(responseData);
      // Kompassi rejects a code that was already redeemed or has passed its
      // lifetime of a minute, so a slow page load between its redirect and
      // this exchange ends here. Nothing is wrong on either side: the user is
      // asked to log in again.
      if (errorResult.success && errorResult.data.error === "invalid_grant") {
        logger.warn(
          `Kompassi login: token endpoint rejected the code with invalid_grant, body ${JSON.stringify(errorResult.data)}`,
        );
        return makeErrorResult(KompassiLoginError.INVALID_GRANT);
      }
      logger.error(
        new Error(
          `Error validating getKompassiTokens response: status ${response.status}, body ${JSON.stringify(redactTokenValues(responseData))}`,
          { cause: result.error },
        ),
      );
      return makeErrorResult(KompassiLoginError.UNKNOWN_ERROR);
    }
    return makeSuccessResult(result.data);
  } catch (error) {
    logger.error(
      new Error("Kompassi login: Error fetching token from Kompassi", {
        cause: error,
      }),
    );
    return makeErrorResult(KompassiLoginError.UNKNOWN_ERROR);
  }
};

const getKompassiUserinfo = async (
  accessToken: string,
): Promise<Result<KompassiUserinfo, KompassiLoginError>> => {
  const url = `${getBaseUrl()}/oidc/userinfo/`;
  const headers = { authorization: `Bearer ${accessToken}` };

  try {
    const response = await fetch(url, { headers });
    const responseData = await response.json();
    const result = KompassiUserinfoSchema.safeParse(responseData);
    if (!result.success) {
      // Don't log the body here - a partially valid response would contain PII
      logger.error(
        new Error(
          `Error validating getKompassiUserinfo response: status ${response.status}`,
          { cause: result.error },
        ),
      );
      return makeErrorResult(KompassiLoginError.UNKNOWN_ERROR);
    }
    return makeSuccessResult(result.data);
  } catch (error) {
    logger.error(
      new Error("Kompassi login: Error fetching userinfo from Kompassi", {
        cause: error,
      }),
    );
    return makeErrorResult(KompassiLoginError.UNKNOWN_ERROR);
  }
};

export const doKompassiLogin = async (
  code: string,
  origin: string,
): Promise<PostKompassiLoginResponse> => {
  const tokensResult = await getKompassiTokens(code, origin);
  if (!tokensResult.ok) {
    return {
      message: "Error getting tokens from Kompassi",
      status: "error",
      errorId:
        tokensResult.error === KompassiLoginError.INVALID_GRANT
          ? "kompassiLoginFailed"
          : "unknown",
    };
  }
  const userinfoResult = await getKompassiUserinfo(
    tokensResult.value.access_token,
  );
  if (!userinfoResult.ok) {
    return {
      message: "Error getting userinfo from Kompassi",
      status: "error",
      errorId: "unknown",
    };
  }
  const userinfo = userinfoResult.value;

  const groupNames = userinfo.groups.filter((groupName) =>
    accessGroups.has(groupName),
  );

  if (groupNames.length === 0) {
    return {
      message: "User not member of any group that would grant access",
      status: "error",
      errorId: "invalidUserGroup",
    };
  }

  const existingUserResult = await findUserByKompassiId(userinfo.sub);
  if (!existingUserResult.ok) {
    return {
      message: "Error finding existing user",
      status: "error",
      errorId: "loginFailed",
    };
  }
  const existingUser = existingUserResult.value;

  if (existingUser) {
    return {
      message: "User login success",
      status: "success",
      username: existingUser.username,
      userGroup: existingUser.userGroup,
      userId: existingUser.userId,
      serial: existingUser.serial,
      groupCode: existingUser.groupCode,
      isGroupCreator: existingUser.isGroupCreator,
      jwt: getJWT(existingUser.userGroup, existingUser),
      eventLogItems: existingUser.eventLogItems,
      kompassiUsernameAccepted: existingUser.kompassiUsernameAccepted,
      kompassiId: existingUser.kompassiId,
      email: existingUser.email || "",
      emailNotificationPermitAsked: existingUser.emailNotificationPermitAsked,
    };
  }

  const serialDocResult = await createSerial();
  const serial = serialDocResult.ok
    ? serialDocResult.value[0]?.serial
    : undefined;
  if (serial === undefined) {
    return {
      message: "Error creating serial for new user",
      status: "error",
      errorId: "loginFailed",
    };
  }

  const derivedUsername = deriveKonstiUsername(userinfo);

  // Check if username already taken
  const findUserResult = await findUser(derivedUsername);
  if (!findUserResult.ok) {
    return {
      errorId: "unknown",
      message: "Finding user failed",
      status: "error",
    };
  }
  const userWithSameUsername = findUserResult.value;

  const newUser = {
    kompassiId: userinfo.sub,
    serial,
    // Kompassi accepts addresses that Konsti's stored-email format rejects,
    // and that format is checked on read: keeping one would make the account
    // unreadable, and so impossible to log into again. The finalize form asks
    // every new Kompassi user for an address anyway.
    email: EMAIL_REGEX.test(userinfo.email) ? userinfo.email : "",
    passwordHash: "",
    userGroup: UserGroup.USER,
    groupCode: "0",
  };

  // The username is only a starting point: the user confirms or replaces it
  // before they can do anything else, so a collision just needs a suffix
  // unique to this account.
  const uniqueUsername = addKompassiIdSuffix(derivedUsername, userinfo.sub);

  let saveUserResult = await saveUser({
    ...newUser,
    username: userWithSameUsername ? uniqueUsername : derivedUsername,
  });

  // Nothing holds the name between the check above and the save, and two
  // people whose Kompassi names quote the same nick now derive the same
  // username - so the loser of that race retries with its own unique name.
  // Only on a rejected unique index: saveUser stores the row before validating
  // it, so retrying after any other error would create a second account.
  if (
    !saveUserResult.ok &&
    saveUserResult.error === MongoDbError.DUPLICATE_KEY &&
    !userWithSameUsername
  ) {
    saveUserResult = await saveUser({
      ...newUser,
      username: uniqueUsername,
    });
  }

  if (!saveUserResult.ok) {
    return {
      message: "Saving user failed",
      status: "error",
      errorId: "loginFailed",
    };
  }
  const saveUserResponse = saveUserResult.value;

  logger.info(`Kompassi login: Saved new user ${saveUserResponse.username}`);

  return {
    message: "User login success",
    status: "success",
    username: saveUserResponse.username,
    userGroup: saveUserResponse.userGroup,
    userId: saveUserResponse.userId,
    serial: saveUserResponse.serial,
    groupCode: saveUserResponse.groupCode,
    isGroupCreator: saveUserResponse.isGroupCreator,
    jwt: getJWT(saveUserResponse.userGroup, saveUserResponse),
    eventLogItems: saveUserResponse.eventLogItems,
    kompassiUsernameAccepted: saveUserResponse.kompassiUsernameAccepted,
    kompassiId: saveUserResponse.kompassiId,
    email: saveUserResponse.email || "",
    emailNotificationPermitAsked: saveUserResponse.emailNotificationPermitAsked,
  };
};

const getVerifiedLoginResponse = (
  user: User,
): PostVerifyKompassiLoginResponse => {
  return {
    message: "Kompassi login status updated",
    status: "success",
    username: user.username,
    kompassiUsernameAccepted: user.kompassiUsernameAccepted,
    jwt: getJWT(user.userGroup, user),
  };
};

export const verifyKompassiLogin = async (
  userId: string,
  newUsername: string,
): Promise<PostVerifyKompassiLoginResponse> => {
  const currentUserResult = await findUserByUserId(userId);
  if (!currentUserResult.ok) {
    return {
      errorId: "unknown",
      message: "Finding user failed",
      status: "error",
    };
  }

  // A form left open in another tab can submit after the name is accepted, and the accepted name
  // stands. The session is still valid, so answer with that name instead of logging the user out.
  const currentUser = currentUserResult.value;
  if (currentUser?.kompassiUsernameAccepted) {
    return getVerifiedLoginResponse(currentUser);
  }

  // Check if username already taken
  const findUserResult = await findUser(newUsername);
  if (!findUserResult.ok) {
    return {
      errorId: "unknown",
      message: "Finding user failed",
      status: "error",
    };
  }

  const existingUser = findUserResult.value;

  // A user keeping their generated name finds their own account here
  if (existingUser && existingUser.userId !== userId) {
    logger.info(
      `Kompassi verify: Username ${existingUser.username} is already registered`,
    );
    return {
      errorId: "usernameNotFree",
      message: "Username in already registered",
      status: "error",
    };
  }

  const userResult = await updateUserKompassiLoginStatus(userId, newUsername);
  if (!userResult.ok) {
    if (userResult.error === MongoDbError.USER_NOT_FOUND) {
      // A simultaneous submit from another tab may have accepted a name first, which stands
      const refreshedUserResult = await findUserByUserId(userId);
      if (
        refreshedUserResult.ok &&
        refreshedUserResult.value?.kompassiUsernameAccepted
      ) {
        return getVerifiedLoginResponse(refreshedUserResult.value);
      }
      // Otherwise the account was removed or is a local one, so tell the client to log out
      // instead of inviting a retry
      return {
        message: "User of the current session not found",
        status: "error",
        errorId: "loginFailed",
      };
    }
    if (userResult.error === MongoDbError.DUPLICATE_KEY) {
      return {
        errorId: "usernameNotFree",
        message: "Username in already registered",
        status: "error",
      };
    }
    return {
      message: "Updating Kompassi login status failed",
      status: "error",
      errorId: "unknown",
    };
  }

  logger.info(
    `Kompassi login: user ${userId} accepted username ${newUsername}`,
  );

  return getVerifiedLoginResponse(userResult.value);
};

export const verifyUpdateUserEmailAddress = async (
  userId: string,
  email: string,
): Promise<PostUpdateUserEmailAddressResponse> => {
  const userResult = await updateUserEmailAddress(userId, email);
  if (!userResult.ok) {
    return {
      message: "Updating user email address failed",
      status: "error",
      errorId: "unknown",
    };
  }

  const user = userResult.value;

  return {
    message: "Email address updated successfully",
    status: "success",
    email: user.email,
    emailNotificationPermitAsked: user.emailNotificationPermitAsked,
    jwt: getJWT(user.userGroup, user),
  };
};
