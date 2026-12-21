import { applyTestEventConfig } from "client/test/test-settings/applyTestEventConfig";
import {
  getTestSettings,
  postTestSettings,
} from "client/test/test-settings/testSettingsServices";
import { submitSetTestTime } from "client/test/test-settings/testSettingsSlice";
import { AppThunk } from "client/types/reduxTypes";
import { loadProgramItems } from "client/utils/loadData";

export const submitGetTestSettings = (): AppThunk<Promise<boolean>> => {
  return async (dispatch, useState): Promise<boolean> => {
    const response = await getTestSettings();

    if (response.status === "error") {
      return false;
    }

    // Before the first render: the app shows its loading screen until this first load resolves,
    // and components read the event config while rendering
    if (!applyTestEventConfig(response.eventConfig)) {
      return false;
    }

    // Only dispatch an actual change: this runs on every data poll, and a
    // no-op dispatch would both rebuild the slice state and fill the Sentry
    // breadcrumb buffer with pings that crowd out useful history
    if (response.testSettings.testTime !== useState().testSettings.testTime) {
      dispatch(submitSetTestTime(response.testSettings.testTime));
    }
    return true;
  };
};

export const submitSetTestSettings = ({
  testTime,
}: {
  testTime: string;
}): AppThunk => {
  return async (dispatch): Promise<void> => {
    const response = await postTestSettings({
      testTime,
    });

    if (response.status === "error") {
      return;
    }

    dispatch(submitSetTestTime(response.testSettings.testTime));

    // Force rerender of memoized program items list
    await loadProgramItems({ forceUpdate: true });
  };
};
