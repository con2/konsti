export enum BackendErrorType {
  NETWORK_ERROR = "backendError.networkError",
  UNAUTHORIZED = "backendError.unauthorized",
  INVALID_REQUEST = "backendError.invalidRequest",
  SESSION_EXPIRED = "backendError.sessionExpired",
  LOGIN_DISABLED = "backendError.loginDisabled",
  UNKNOWN = "backendError.unknown",
}

// Kept out of BackendErrorType so neither a plain error key nor an errorReason
// can be the API error, whose message needs params
export enum ApiErrorType {
  API_ERROR = "backendError.apiError",
}

// Errors are stored as translation keys and translated when rendered, so
// matching an error for removal keeps working across language switches. The
// message params exist only on the API error variant so that a plain
// { messageKey } payload always deep-equals the stored error when removing it.
export type BackendError =
  | {
      messageKey: ApiErrorType.API_ERROR;
      method: string;
      url: string;
      errorReason: BackendErrorType;
    }
  | {
      messageKey: BackendErrorType;
    };

export type AppMessage = BackendError;
