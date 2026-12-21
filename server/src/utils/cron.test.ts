import { describe, expect, test, vi } from "vitest";
import { serverConfig } from "server/config/serverConfig";
import { findOrCreateSettings } from "server/features/settings/settingsRepository";
import {
  cronTestTime,
  useCronTestServer,
} from "server/test/utils/cronTestServer";
import { unsafelyUnwrap } from "server/test/utils/unsafelyUnwrapResult";
import { startCronJobs } from "server/utils/cron";
import { stopCronJobs } from "server/utils/cronInstance";
import { logger } from "server/utils/logger";

const infoLoggerSpy = vi.spyOn(logger, "info");

useCronTestServer();

describe("Cronjob registration", () => {
  // Far-future schedule so the jobs never fire during the test
  const nextNewYear = "0 0 1 1 *";

  test("should start enabled cronjobs and stop them", async () => {
    vi.spyOn(serverConfig, "get").mockReturnValue({
      ...serverConfig.get(),
      autoUpdateProgramEnabled: true,
      autoAssignAttendeesEnabled: true,
      programUpdateInterval: nextNewYear,
      autoAssignInterval: nextNewYear,
    });

    await startCronJobs();

    expect(infoLoggerSpy).toHaveBeenCalledWith(
      "Start cronjob: program auto update",
    );
    expect(infoLoggerSpy).toHaveBeenCalledWith(
      "Start cronjob: automatic attendee assignment",
    );
    expect(infoLoggerSpy).not.toHaveBeenCalledWith(
      "Cronjob disabled in config: program auto update",
    );
    expect(infoLoggerSpy).not.toHaveBeenCalledWith(
      "Cronjob disabled in config: automatic attendee assignment",
    );

    stopCronJobs();

    expect(infoLoggerSpy).toHaveBeenCalledWith("CronJobs stopped");
  });

  test("should not start cronjobs disabled in config", async () => {
    vi.spyOn(serverConfig, "get").mockReturnValue({
      ...serverConfig.get(),
      autoUpdateProgramEnabled: false,
      autoAssignAttendeesEnabled: false,
    });

    await startCronJobs();

    expect(infoLoggerSpy).not.toHaveBeenCalledWith(
      "Start cronjob: program auto update",
    );
    expect(infoLoggerSpy).not.toHaveBeenCalledWith(
      "Start cronjob: automatic attendee assignment",
    );
    expect(infoLoggerSpy).toHaveBeenCalledWith(
      "Cronjob disabled in config: program auto update",
    );
    expect(infoLoggerSpy).toHaveBeenCalledWith(
      "Cronjob disabled in config: automatic attendee assignment",
    );

    // startCronJobs still records this instance as the latest started one
    const settings = unsafelyUnwrap(await findOrCreateSettings());
    expect(settings.latestServerStartTime).toEqual(cronTestTime);
  });
});
