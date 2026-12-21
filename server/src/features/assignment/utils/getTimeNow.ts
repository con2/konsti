import { MongoDbError } from "shared/types/api/errors";
import { Result, makeSuccessResult } from "shared/utils/result";
import { serverConfig } from "server/config/serverConfig";
import { getServerEnv } from "server/config/serverEnv";
import { findTestSettings } from "server/test/test-settings/testSettingsRepository";

export const getTimeNow = async (): Promise<Result<Date, MongoDbError>> => {
  if (
    getServerEnv().SETTINGS !== "production" &&
    serverConfig.get().useTestTime
  ) {
    const findTestSettingsResult = await findTestSettings();
    if (!findTestSettingsResult.ok) {
      return findTestSettingsResult;
    }
    const { testTime } = findTestSettingsResult.value;
    // An unset mocked time means the real clock, not an unparseable date
    return makeSuccessResult(testTime ? new Date(testTime) : new Date());
  }

  return makeSuccessResult(new Date());
};
