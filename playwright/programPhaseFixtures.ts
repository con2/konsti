import { APIRequestContext } from "@playwright/test";
import { TestEventConfig } from "shared/test-types/api/testEventConfig";
import { twoPhaseProgramItem } from "shared/tests/programItemFixtures";
import { testProgramItem2 } from "shared/tests/testProgramItem";
import { Tag } from "shared/types/models/programItem";
import {
  addProgramItems,
  populateDb,
  setEventConfig,
} from "playwright/playwrightUtils";

interface ProgramPhaseTimes {
  preWeekStart: Date;
  mainEventStart: Date;
  eventConfig?: TestEventConfig;
}

// Seeds one program item from the pre-convention week and one from the main event, titled
// "Pre-week program" and "Main event program", for the specs comparing how the two are shown
export const seedProgramPhases = async (
  request: APIRequestContext,
  { preWeekStart, mainEventStart, eventConfig }: ProgramPhaseTimes,
): Promise<void> => {
  await populateDb(request, { clean: true, users: true, admin: true });
  if (eventConfig) {
    await setEventConfig(request, eventConfig);
  }
  await addProgramItems(request, [
    twoPhaseProgramItem(preWeekStart.toISOString(), {
      title: "Pre-week program",
      tags: [Tag.PRE_CONVENTION_WEEK],
    }),
    twoPhaseProgramItem(mainEventStart.toISOString(), {
      programItem: testProgramItem2,
      title: "Main event program",
    }),
  ]);
};
