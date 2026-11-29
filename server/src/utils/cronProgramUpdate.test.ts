import { addSeconds, subSeconds } from "date-fns";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { KompassiError } from "shared/types/api/errors";
import { makeErrorResult } from "shared/utils/result";
import { findProgramItems } from "server/features/program-item/programItemRepository";
import {
  acquireAssignmentLock,
  findOrCreateSettings,
  getLatestServerStartTime,
  saveSettings,
} from "server/features/settings/settingsRepository";
import { testHelperWrapper } from "server/kompassi/getProgramItemsFromKompassi";
import {
  cronTestTime,
  databaseUnavailable,
  useCronTestServer,
} from "server/test/utils/cronTestServer";
import { mockNotificationQueue } from "server/test/utils/mockNotificationQueue";
import { unsafelyUnwrap } from "server/test/utils/unsafelyUnwrapResult";
import { autoUpdateProgramItems } from "server/utils/cronProgramUpdate";
import { logger } from "server/utils/logger";

const previousJobRunning = 30; // Seconds since last run
const previousJobFinished = 31; // Seconds since last run

const infoLoggerSpy = vi.spyOn(logger, "info");
const errorLoggerSpy = vi.spyOn(logger, "error");

const { mockNotificationQueueModule } = await vi.hoisted(
  () => import("server/test/utils/mockNotificationQueueModule"),
);
vi.mock(import("server/utils/notificationQueue"), mockNotificationQueueModule);

vi.mock(
  import("server/features/settings/settingsRepository"),
  async (importOriginal) => {
    const original = await importOriginal();
    return {
      ...original,
      getLatestServerStartTime: vi.fn(original.getLatestServerStartTime),
    };
  },
);

useCronTestServer();

beforeEach(() => {
  mockNotificationQueue();
});

afterEach(() => {
  infoLoggerSpy.mockClear();
  errorLoggerSpy.mockClear();
  vi.mocked(getLatestServerStartTime).mockReset();
});

describe("Program update cronjob", () => {
  test("should run program update and set programUpdateLastRun time", async () => {
    const oldTime = subSeconds(
      new Date(cronTestTime),
      previousJobFinished,
    ).toISOString();
    await saveSettings({ programUpdateLastRun: oldTime });

    await autoUpdateProgramItems();

    expect(infoLoggerSpy).toHaveBeenCalledWith(
      "Auto update not running, continue",
    );
    expect(infoLoggerSpy).toHaveBeenCalledWith(
      "***** Program items auto update completed",
    );

    const settings = unsafelyUnwrap(await findOrCreateSettings());
    expect(settings.programUpdateLastRun).toEqual(cronTestTime);
  });

  test("should log error if program update fails", async () => {
    const oldTime = subSeconds(
      new Date(cronTestTime),
      previousJobFinished,
    ).toISOString();
    await saveSettings({ programUpdateLastRun: oldTime });
    vi.spyOn(testHelperWrapper, "getEventProgramItems").mockResolvedValueOnce(
      makeErrorResult(KompassiError.UNKNOWN_ERROR),
    );

    await autoUpdateProgramItems();

    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error(
        "***** Program items auto update failed: Loading program items from Kompassi failed",
      ),
    );
    expect(infoLoggerSpy).not.toHaveBeenCalledWith(
      "***** Program items auto update completed",
    );
  });

  test("should not start update if program update is already running", async () => {
    const oldTime = subSeconds(
      new Date(cronTestTime),
      previousJobRunning,
    ).toISOString();
    await saveSettings({ programUpdateLastRun: oldTime });

    await autoUpdateProgramItems();

    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error("Program auto update already running, stop"),
    );
    expect(infoLoggerSpy).not.toHaveBeenCalledWith(
      "***** Program items auto update completed",
    );

    const settings = unsafelyUnwrap(await findOrCreateSettings());
    expect(settings.programUpdateLastRun).toEqual(oldTime);
  });

  test("if cronjob is run twice, should run program update only once", async () => {
    const oldTime = subSeconds(
      new Date(cronTestTime),
      previousJobFinished,
    ).toISOString();
    await saveSettings({ programUpdateLastRun: oldTime });

    await Promise.all([autoUpdateProgramItems(), autoUpdateProgramItems()]);

    expect(infoLoggerSpy).toHaveBeenCalledWith(
      "Auto update not running, continue",
    );
    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error("Program auto update already running, stop"),
    );
    expect(infoLoggerSpy).toHaveBeenCalledWith(
      "***** Program items auto update completed",
    );

    const settings = unsafelyUnwrap(await findOrCreateSettings());
    expect(settings.programUpdateLastRun).toEqual(cronTestTime);
  });

  test("should not run program update if newer server instance is started", async () => {
    const newerTime = addSeconds(new Date(cronTestTime), 1).toISOString();
    await saveSettings({ latestServerStartTime: newerTime });

    await autoUpdateProgramItems();

    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error(
        "Cronjobs: Newer server instance running, stopping cronjobs on this instance",
      ),
    );
    expect(infoLoggerSpy).not.toHaveBeenCalledWith(
      "***** Program items auto update completed",
    );

    const settings = unsafelyUnwrap(await findOrCreateSettings());
    expect(settings.latestServerStartTime).toEqual(newerTime);
  });

  test("should not run program update and log error if stored server start time is older than this instance", async () => {
    const olderTime = subSeconds(new Date(cronTestTime), 1).toISOString();
    await saveSettings({ latestServerStartTime: olderTime });

    await autoUpdateProgramItems();

    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error(
        `Cronjobs: Stored server start time ${olderTime} is older than this instance's start time ${cronTestTime}`,
      ),
    );
    expect(infoLoggerSpy).not.toHaveBeenCalledWith(
      "***** Program items auto update completed",
    );
  });

  test("should log an error when a lottery still holds the lock at the program update", async () => {
    const oldTime = subSeconds(
      new Date(cronTestTime),
      previousJobFinished,
    ).toISOString();
    await saveSettings({ programUpdateLastRun: oldTime });
    // A run holds the in-progress lock
    await acquireAssignmentLock();

    await autoUpdateProgramItems();

    expect(errorLoggerSpy).toHaveBeenCalledWith(
      new Error(
        "***** Program items auto update failed: Lottery in progress, program items not updated",
      ),
    );
    expect(infoLoggerSpy).not.toHaveBeenCalledWith(
      "***** Program items auto update completed",
    );
    expect(unsafelyUnwrap(await findProgramItems())).toEqual([]);
  });

  test("should leave a failed server instance check to the next tick", async () => {
    vi.mocked(getLatestServerStartTime).mockResolvedValueOnce(
      databaseUnavailable,
    );

    await autoUpdateProgramItems();

    // Asked once, with no retry of its own: the next tick is five minutes away
    expect(getLatestServerStartTime).toHaveBeenCalledTimes(1);
    expect(infoLoggerSpy).not.toHaveBeenCalledWith(
      "***** Program items auto update completed",
    );
    expect(unsafelyUnwrap(await findProgramItems())).toEqual([]);
  });
});
