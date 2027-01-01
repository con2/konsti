import { describe, expect, test } from "vitest";
import {
  ApiErrorType,
  AppMessage,
  BackendErrorType,
  NoticeType,
} from "client/types/appMessageTypes";
import { AdminState } from "client/types/reduxTypes";
import {
  addAppMessage,
  adminReducer,
  removeAppMessage,
  updateServerAppBuildTime,
} from "client/views/admin/adminSlice";

const initialState = (): AdminState => adminReducer(undefined, { type: "" });

// Half the default 60 s poll interval, matching the confirmation window
const confirmWindowMs = 30_000;

const report = (
  state: AdminState,
  buildTime: string,
  receivedAt: number,
): AdminState =>
  adminReducer(state, updateServerAppBuildTime({ buildTime, receivedAt }));

describe("updateServerAppBuildTime", () => {
  test("confirms a build only after it stays the candidate for the confirmation window", () => {
    let state = report(initialState(), "1700000000", 0);
    expect(state.serverAppBuildTime).toEqual("");

    state = report(state, "1700000000", confirmWindowMs - 1);
    expect(state.serverAppBuildTime).toEqual("");

    state = report(state, "1700000000", confirmWindowMs);
    expect(state.serverAppBuildTime).toEqual("1700000000");
  });

  test("does not confirm a burst of polls from a single instant", () => {
    let state = report(initialState(), "2000", 0);
    state = report(state, "2000", 1000);
    state = report(state, "2000", 2000);
    expect(state.serverAppBuildTime).toEqual("");
  });

  test("alternating builds during a rolling deploy reset the window", () => {
    let state = initialState();
    state = report(state, "1000", 0);
    state = report(state, "2000", 60_000);
    state = report(state, "1000", 120_000);
    state = report(state, "2000", 180_000);
    expect(state.serverAppBuildTime).toEqual("");

    // Once the rollout settles, the next full poll interval confirms
    state = report(state, "2000", 240_000);
    expect(state.serverAppBuildTime).toEqual("2000");
  });

  test("keeps the confirmed build while a single differing poll arrives", () => {
    let state = initialState();
    state = report(state, "1700000000", 0);
    state = report(state, "1700000000", 60_000);
    expect(state.serverAppBuildTime).toEqual("1700000000");

    state = report(state, "1700000900", 120_000);
    expect(state.serverAppBuildTime).toEqual("1700000000");
  });

  test("confirms a redeploy of the same code, which carries a later build time", () => {
    let state = report(initialState(), "1700000000", 0);
    state = report(state, "1700000000", confirmWindowMs);
    expect(state.serverAppBuildTime).toEqual("1700000000");

    state = report(state, "1700000900", 60_000);
    state = report(state, "1700000900", 60_000 + confirmWindowMs);
    expect(state.serverAppBuildTime).toEqual("1700000900");
  });
});

describe("app messages", () => {
  const networkError: AppMessage = {
    messageKey: BackendErrorType.NETWORK_ERROR,
  };
  const sessionExpired: AppMessage = {
    messageKey: NoticeType.SESSION_EXPIRED,
  };
  const getApiError = (url: string): AppMessage => {
    return {
      messageKey: ApiErrorType.API_ERROR,
      method: "GET",
      url,
      errorReason: BackendErrorType.UNKNOWN,
    };
  };

  const stateWith = (...appMessages: AppMessage[]): AdminState => {
    return appMessages.reduce(
      (state, appMessage) => adminReducer(state, addAppMessage(appMessage)),
      initialState(),
    );
  };

  test("keeps different messages in the order they were added", () => {
    const state = stateWith(sessionExpired, networkError);
    expect(state.appMessages).toEqual([sessionExpired, networkError]);
  });

  test("ignores a message that is already shown", () => {
    const state = stateWith(networkError, sessionExpired, { ...networkError });
    expect(state.appMessages).toEqual([networkError, sessionExpired]);
  });

  test("removes only the given message", () => {
    const state = adminReducer(
      stateWith(networkError, sessionExpired),
      removeAppMessage({ ...networkError }),
    );
    expect(state.appMessages).toEqual([sessionExpired]);
  });

  test("tells API errors apart by their details", () => {
    const state = stateWith(
      getApiError("/api/a"),
      getApiError("/api/b"),
      getApiError("/api/a"),
    );
    expect(state.appMessages).toEqual([
      getApiError("/api/a"),
      getApiError("/api/b"),
    ]);

    expect(
      adminReducer(state, removeAppMessage(getApiError("/api/a"))).appMessages,
    ).toEqual([getApiError("/api/b")]);
  });
});
