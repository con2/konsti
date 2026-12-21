import { expect, test } from "@playwright/test";
import { addHours, max, startOfHour, subDays } from "date-fns";
import { eventConfig } from "shared/config/eventConfig";
import { hoursIntoEvent } from "shared/tests/programItemFixtures";
import { ProgramType } from "shared/types/models/programItem";
import { ProgramListPage } from "playwright/pages/ProgramListPage";
import { login, postTestSettings } from "playwright/playwrightUtils";
import { seedProgramPhases } from "playwright/programPhaseFixtures";

const mainEventProgramVisibleTime = subDays(
  new Date(eventConfig.get().eventStartTime),
  1,
);

// The pre-convention week program is over before the main event program becomes visible,
// and the main event program starts after it has. The pre-week start sits a day before the
// clock the first test sets, and the main event start on a whole hour past the clock the
// second one sets, whichever of the event and that clock comes later, so neither is asserted
// at a boundary and a lottery item never lands off the hour.
const programPhaseTimes = {
  preWeekStart: subDays(mainEventProgramVisibleTime, 2),
  mainEventStart: max([
    new Date(hoursIntoEvent(3)),
    startOfHour(addHours(mainEventProgramVisibleTime, 3)),
  ]),
  eventConfig: {
    mainEventProgramVisibleTime: mainEventProgramVisibleTime.toISOString(),
    // The program items are lottery ones, and the specs filter the list to this type
    twoPhaseSignupProgramTypes: [ProgramType.TABLETOP_RPG],
  },
};

test("Before main event program is visible, only pre-convention week program is shown", async ({
  page,
  request,
}) => {
  await seedProgramPhases(request, programPhaseTimes);
  await postTestSettings(request, {
    testTime: subDays(mainEventProgramVisibleTime, 1).toISOString(),
  });
  await login(page, request, { username: "test1", password: "test" });
  await page.goto("/");

  const programList = new ProgramListPage(page);
  await programList.gotoAllProgram();
  await programList.selectProgramType("Tabletop RPG");
  await programList.selectStartingTime("All");

  await expect(
    programList.itemByTitle("Pre-week program").container,
  ).toHaveCount(1);
  await expect(
    programList.itemByTitle("Main event program").container,
  ).toHaveCount(0);
});

test("After main event program is visible, main event program is shown and pre-convention week is not upcoming", async ({
  page,
  request,
}) => {
  await seedProgramPhases(request, programPhaseTimes);
  await postTestSettings(request, {
    testTime: addHours(mainEventProgramVisibleTime, 1).toISOString(),
  });
  await login(page, request, { username: "test1", password: "test" });
  await page.goto("/");

  const programList = new ProgramListPage(page);
  await programList.gotoAllProgram();
  await programList.selectProgramType("Tabletop RPG");

  // All program is visible now
  await programList.selectStartingTime("All");
  await expect(
    programList.itemByTitle("Pre-week program").container,
  ).toHaveCount(1);
  await expect(
    programList.itemByTitle("Main event program").container,
  ).toHaveCount(1);

  // Pre-convention week program is no longer shown in the upcoming list
  await programList.selectStartingTime("Upcoming");
  await expect(
    programList.itemByTitle("Main event program").container,
  ).toHaveCount(1);
  await expect(
    programList.itemByTitle("Pre-week program").container,
  ).toHaveCount(0);
});
