export interface ApiResult {
  status: "success";
  message: string;
}

export interface ApiError {
  status: "error";
  errorId: string;
  message: string;
}

export enum MongoDbError {
  UNKNOWN_ERROR = "unknownError",
  PROGRAM_ITEM_NOT_FOUND = "programItemNotFound",
  USER_NOT_FOUND = "userNotFound",
  SIGNUP_QUESTION_NOT_FOUND = "signupQuestionNotFound",
  SIGNUP_NOT_FOUND = "signupNotFound",
  SETTINGS_NOT_FOUND = "settingsNotFound",
  USER_OR_LOG_ITEM_NOT_FOUND = "userOrLogItemNotFound",
  ASSIGNMENT_LOCK_HELD = "assignmentLockHeld",
  // A unique index rejected the write. Distinct from UNKNOWN_ERROR because it
  // means nothing was stored, so a caller can safely retry with a different value.
  DUPLICATE_KEY = "duplicateKey",
  // A new user's serial is already taken, which retrying with another username cannot fix
  DUPLICATE_SERIAL = "duplicateSerial",
}

export enum KompassiError {
  UNKNOWN_ERROR = "unknownError",
  NO_PROGRAM_ITEMS = "noProgramItems",
  NO_VALID_PROGRAM_ITEMS = "noValidProgramItems",
  INVALID_RESPONSE = "invalidResponse",
}

export enum KompassiLoginError {
  UNKNOWN_ERROR = "unknownError",
  INVALID_GRANT = "invalidGrant",
}

export enum AssignmentError {
  UNKNOWN_ERROR = "unknownError",
}

export enum BcryptError {
  UNKNOWN_ERROR = "unknownError",
}

export enum QueueError {
  FAILED_TO_PUSH = "failedToPush",
}
