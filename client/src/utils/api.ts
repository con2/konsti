import { addBreadcrumb } from "@sentry/react";
import {
  DeleteEndpoints,
  GetEndpoints,
  PostEndpoints,
} from "shared/types/api/endpoints";
import { ApiError } from "shared/types/api/errors";
import { KompassiRedirectResponse } from "shared/types/api/login";
import { clientConfig } from "client/config/clientConfig";
import { fetchWithTimeout } from "client/utils/fetchWithTimeout";
import { getJWT } from "client/utils/getJWT";
import {
  isBackgroundRequest,
  onRequestFailure,
  onRequestSuccess,
  shouldTreatHttpErrorAsNetworkError,
  showApiError,
} from "client/utils/networkErrorPolicy";

enum HttpMethod {
  GET = "GET",
  POST = "POST",
  DELETE = "DELETE",
}

interface ApiResponse<T> {
  data: T;
}

const baseURL = clientConfig.get().apiServerUrl;

const REQUEST_TIMEOUT_MS = 60000;

const networkErrorResponse = <T>(background: boolean): ApiResponse<T> => {
  onRequestFailure(background);

  const error: ApiError = {
    errorId: "unknown",
    message: "Network error",
    status: "error",
  };
  return { data: error as T };
};

const isApiError = (data: unknown): data is ApiError => {
  return (
    typeof data === "object" &&
    data !== null &&
    "status" in data &&
    data.status === "error"
  );
};

// A failure the server handled arrives as a 200 with an error body, which the fetch breadcrumb
// records as a success. The query string is left out because it can carry a group code.
const addErrorBodyBreadcrumb = (
  method: HttpMethod,
  url: string,
  data: unknown,
): void => {
  if (!isApiError(data)) {
    return;
  }
  addBreadcrumb({
    category: "api",
    level: "error",
    message: `${method} ${url.split("?", 1)[0]}`,
    data: { errorId: data.errorId },
  });
};

const apiFetch = async <T>(
  url: string,
  method: HttpMethod,
  body?: unknown,
): Promise<ApiResponse<T>> => {
  const background = isBackgroundRequest(method, url);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  const authToken = getJWT();
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let response: Response;
  try {
    response = await fetchWithTimeout(`${baseURL}${url}`, REQUEST_TIMEOUT_MS, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return networkErrorResponse<T>(background);
  }

  onRequestSuccess();

  // Reading the response body can reject with AbortError if the page unloads
  // mid-response, so json() calls need the same error handling as fetch()

  // A redirect response carries its target in a JSON body
  if ([301, 302].includes(response.status)) {
    let data: KompassiRedirectResponse;
    try {
      data = (await response.json()) as KompassiRedirectResponse;
    } catch {
      return networkErrorResponse<T>(background);
    }
    location.href = data.location;
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    return new Promise<ApiResponse<T>>(() => {});
  }

  if (!response.ok) {
    if (shouldTreatHttpErrorAsNetworkError(background)) {
      return networkErrorResponse<T>(background);
    }

    showApiError(method, url, response.status);

    const error: ApiError = {
      errorId: "unknown",
      message: "Invalid API response",
      status: "error",
    };
    return { data: error as T };
  }

  try {
    const data = (await response.json()) as T;
    addErrorBodyBreadcrumb(method, url, data);
    return { data };
  } catch {
    return networkErrorResponse<T>(background);
  }
};

// An endpoint that takes no request also takes no options
type RequestArgs<Request, Options> = Request extends undefined
  ? []
  : [options: Options];

export const api = {
  post: async <E extends keyof PostEndpoints>(
    url: E,
    ...[data]: RequestArgs<
      PostEndpoints[E]["request"],
      PostEndpoints[E]["request"]
    >
  ): Promise<ApiResponse<PostEndpoints[E]["response"]>> => {
    return await apiFetch(url, HttpMethod.POST, data);
  },

  get: async <E extends keyof GetEndpoints>(
    url: E,
    ...[options]: RequestArgs<
      GetEndpoints[E]["request"],
      { params: GetEndpoints[E]["request"] }
    >
  ): Promise<ApiResponse<GetEndpoints[E]["response"]>> => {
    let fetchUrl: string = url;
    if (options?.params) {
      const searchParams = new URLSearchParams(options.params);
      fetchUrl = `${url}?${searchParams.toString()}`;
    }
    return await apiFetch(fetchUrl, HttpMethod.GET);
  },

  delete: async <E extends keyof DeleteEndpoints>(
    url: E,
    options: { data: DeleteEndpoints[E]["request"] },
  ): Promise<ApiResponse<DeleteEndpoints[E]["response"]>> => {
    return await apiFetch(url, HttpMethod.DELETE, options.data);
  },
};
