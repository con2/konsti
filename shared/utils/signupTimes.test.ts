import { addMinutes, differenceInMinutes, subMinutes } from "date-fns";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { eventConfig } from "shared/config/eventConfig";
import { EventConfig } from "shared/config/eventConfigTypes";
import {
  testProgramItem,
  testProgramItem2,
} from "shared/tests/testProgramItem";
import { ProgramType, Tag } from "shared/types/models/programItem";
import {
  getDirectSignupEndTime,
  getDirectSignupEnded,
  getDirectSignupInProgress,
  getDirectSignupStartTime,
  getDirectSignupStarted,
  getLotteryRunTime,
  getLotterySignupEndTime,
  getLotterySignupEnded,
  getLotterySignupInProgress,
  getLotterySignupNotStarted,
  getLotterySignupStartTime,
  getPhaseGapInProgress,
  hasLotteryAlreadyRun,
  isSameStartTime,
  lotteryRanForProgramItem,
  tooEarlyForLotterySignup,
  willNotBeLotteried,
} from "shared/utils/signupTimes";

const friday = "2023-07-28";
const saturday = "2023-07-29";
const sunday = "2023-07-30";

// The base every test runs against. Built once from the real config rather than
// spread from eventConfig.get() inside the mock: eventConfig.get is already a spy by
// then, so that would spread whatever the previous test mocked and let overrides
// accrete across describes in file order. Describes needing more spread this.
const baseEventConfig: EventConfig = {
  ...eventConfig.get(),
  eventStartTime: `${friday}T12:00:00Z`,
  fixedLotterySignupTime: null,
  enableRollingDirectSignupPreviousDay: true,
  rollingDirectSignupEarliestStartTime: null,
  twoPhaseSignupProgramTypes: [ProgramType.TABLETOP_RPG],
  directSignupWindows: {
    larp: [
      // Friday
      {
        signupWindowStart: `${friday}T12:00:00Z`, // Fri 15:00 GMT+3
        signupWindowClose: `${friday}T21:00:00Z`, // Fri 24:00 GMT+3
      },
      // Saturday morning / day
      {
        signupWindowStart: `${friday}T15:00:00Z`, // Fri 18:00 GMT+3
        signupWindowClose: `${saturday}T15:00:00Z`, // Sat 18:00 GMT+3
      },
      // Saturday evening
      {
        signupWindowStart: `${saturday}T08:00:00Z`, // Sat 11:00 GMT+3
        signupWindowClose: `${saturday}T21:00:00Z`, // Sat 24:00 GMT+3
      },
      // Sunday
      {
        signupWindowStart: `${saturday}T12:00:00Z`, // Sat 15:00 GMT+3
        signupWindowClose: `${sunday}T21:00:00Z`, // Sun 24:00 GMT+3
      },
    ],
  },
  rollingDirectSignupProgramTypes: [ProgramType.WORKSHOP],
};

beforeEach(() => {
  vi.spyOn(eventConfig, "get").mockReturnValue(baseEventConfig);
});

describe("Lottery sign-up", () => {
  test.each([
    {
      case: "RPG starting at 15:00 should have sign-up starting at 15:00",
      startTime: `${friday}T12:00:00.000Z`,
      signupStartTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "RPG starting at 16:00 should have sign-up starting at 15:00",
      startTime: `${friday}T13:00:00.000Z`,
      signupStartTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "RPG starting at 17:00 should have sign-up starting at 15:00",
      startTime: `${friday}T14:00:00.000Z`,
      signupStartTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "RPG starting at 18:00 should have sign-up starting at 15:00",
      startTime: `${friday}T15:00:00.000Z`,
      signupStartTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "RPG starting at 19:00 should have sign-up starting at 15:00",
      startTime: `${friday}T16:00:00.000Z`,
      signupStartTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "RPG starting at 20:00 should have sign-up starting at 16:00",
      startTime: `${friday}T17:00:00.000Z`,
      signupStartTime: `${friday}T13:00:00.000Z`,
    },
    {
      case: "RPG starting at 21:00 should have sign-up starting at 17:00",
      startTime: `${friday}T18:00:00.000Z`,
      signupStartTime: `${friday}T14:00:00.000Z`,
    },
  ])("$case", ({ startTime, signupStartTime }) => {
    const programItem = { ...testProgramItem, startTime };
    expect(getLotterySignupStartTime(programItem).toISOString()).toEqual(
      signupStartTime,
    );
  });
});

describe("Early lottery sign-up", () => {
  test.each([
    {
      case: "RPG starting at 09:00 should have sign-up starting at 22:00",
      startTime: `${saturday}T06:00:00.000Z`,
      signupStartTime: `${friday}T19:00:00.000Z`,
    },
    {
      case: "RPG starting at 10:00 should have sign-up starting at 22:00",
      startTime: `${saturday}T07:00:00.000Z`,
      signupStartTime: `${friday}T19:00:00.000Z`,
    },
    {
      case: "RPG starting at 11:00 should have sign-up starting at 07:00",
      startTime: `${saturday}T08:00:00.000Z`,
      signupStartTime: `${saturday}T04:00:00.000Z`,
    },
    {
      case: "RPG starting at 12:00 should have sign-up starting at 08:00",
      startTime: `${saturday}T09:00:00.000Z`,
      signupStartTime: `${saturday}T05:00:00.000Z`,
    },
    {
      case: "RPG starting at 09:15 should have sign-up starting at 22:00, not 22:15",
      startTime: `${saturday}T06:15:00.000Z`,
      signupStartTime: `${friday}T19:00:00.000Z`,
    },
  ])("$case", ({ startTime, signupStartTime }) => {
    const programItem = { ...testProgramItem, startTime };
    expect(getLotterySignupStartTime(programItem).toISOString()).toEqual(
      signupStartTime,
    );
  });
});

describe("Two phase direct sign-up", () => {
  test.each([
    {
      case: "RPG starting at 15:00 should have sign-up starting at 15:00",
      startTime: `${friday}T12:00:00.000Z`,
      signupStartTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "RPG starting at 16:00 should have sign-up starting at 15:00",
      startTime: `${friday}T13:00:00.000Z`,
      signupStartTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "RPG starting at 17:00 should have sign-up starting at 15:00",
      startTime: `${friday}T14:00:00.000Z`,
      signupStartTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "RPG starting at 18:00 should have sign-up starting at 16:15",
      startTime: `${friday}T15:00:00.000Z`,
      signupStartTime: `${friday}T13:15:00.000Z`,
    },
    {
      case: "RPG starting at 19:00 should have sign-up starting at 17:15",
      startTime: `${friday}T16:00:00.000Z`,
      signupStartTime: `${friday}T14:15:00.000Z`,
    },
    {
      case: "RPG starting at 20:00 should have sign-up starting at 18:15",
      startTime: `${friday}T17:00:00.000Z`,
      signupStartTime: `${friday}T15:15:00.000Z`,
    },
  ])("$case", ({ startTime, signupStartTime }) => {
    const programItem = { ...testProgramItem, startTime };
    expect(getDirectSignupStartTime(programItem).toISOString()).toEqual(
      signupStartTime,
    );
  });

  // The clamp and the lottery cutoff have to draw one line: a program item offered a lottery
  // whose direct sign-up opened with the event would take first-come sign-ups while still
  // accepting lottery entries
  test("RPG starting at the lottery cutoff gets a gap, and one a minute earlier gets none", () => {
    const cutoff = `${friday}T15:00:00.000Z`;
    const atCutoff = { ...testProgramItem, startTime: cutoff };
    const beforeCutoff = {
      ...testProgramItem,
      startTime: subMinutes(new Date(cutoff), 1).toISOString(),
    };

    expect(tooEarlyForLotterySignup(atCutoff)).toEqual(false);
    expect(getDirectSignupStartTime(atCutoff).toISOString()).toEqual(
      `${friday}T13:15:00.000Z`,
    );

    expect(tooEarlyForLotterySignup(beforeCutoff)).toEqual(true);
    expect(getDirectSignupStartTime(beforeCutoff).toISOString()).toEqual(
      `${friday}T12:00:00.000Z`,
    );
  });
});

// The first slots have no lottery window to be gapped from: lottery sign-up cannot open before
// the event, so for them it would close at or before it opened
describe("Too early for lottery sign-up", () => {
  test("An RPG starting with the event is too early for a lottery sign-up", () => {
    const programItem = {
      ...testProgramItem,
      startTime: `${friday}T12:00:00.000Z`,
    };
    expect(tooEarlyForLotterySignup(programItem)).toEqual(true);
  });

  test("An RPG starting past the cutoff takes lottery sign-ups", () => {
    const programItem = {
      ...testProgramItem,
      startTime: `${friday}T16:00:00.000Z`,
    };
    expect(tooEarlyForLotterySignup(programItem)).toEqual(false);
  });

  test("A batched RPG is judged by the time its lottery runs, not its own", () => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      startTimesByParentIds: new Map([
        [testProgramItem.parentId, `${friday}T16:00:00.000Z`],
      ]),
    });
    // Its own start time is inside the cutoff, the batch it is lotteried in is past it
    const programItem = {
      ...testProgramItem,
      startTime: `${friday}T13:00:00.000Z`,
    };
    expect(tooEarlyForLotterySignup(programItem)).toEqual(false);
  });
});

describe("Pre-convention week direct sign-up", () => {
  const preConventionWeekSignupStartTime = `${friday}T17:00:00.000Z`;

  beforeEach(() => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      preConventionWeekSignupStartTime,
    });
  });

  const preConventionWeekItem = {
    ...testProgramItem,
    tags: [Tag.PRE_CONVENTION_WEEK],
    startTime: `${saturday}T12:00:00.000Z`,
  };

  test("sign-up starts at the configured pre-convention week sign-up start time", () => {
    const signupStartTime = getDirectSignupStartTime(preConventionWeekItem);
    expect(signupStartTime.toISOString()).toEqual(
      preConventionWeekSignupStartTime,
    );
  });

  test("sign-up is not in progress before pre-convention week sign-up start time", () => {
    const timeNow = subMinutes(new Date(preConventionWeekSignupStartTime), 1);
    expect(getDirectSignupInProgress(preConventionWeekItem, timeNow)).toEqual(
      false,
    );
  });

  test("sign-up is in progress after pre-convention week sign-up start time", () => {
    const timeNow = new Date(preConventionWeekSignupStartTime);
    expect(getDirectSignupInProgress(preConventionWeekItem, timeNow)).toEqual(
      true,
    );
  });

  test("an always open program item outside the pre-convention week opens with the event", () => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      preConventionWeekSignupStartTime,
      directSignupAlwaysOpenIds: [testProgramItem.programItemId],
    });
    expect(getDirectSignupStartTime(testProgramItem).toISOString()).toEqual(
      new Date(baseEventConfig.eventStartTime).toISOString(),
    );
  });

  test("direct sign-up opens with the event when no pre-convention week start time is configured", () => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      preConventionWeekSignupStartTime: null,
    });
    expect(
      getDirectSignupStartTime(preConventionWeekItem).toISOString(),
    ).toEqual(new Date(baseEventConfig.eventStartTime).toISOString());
  });
});

describe("Parent start time override via 'startTimesByParentIds'", () => {
  // Own start time is later than the parent start time, so sign-up times computed
  // from the parent start time differ from the ones computed from the own start time
  const ownStartTime = `${saturday}T15:00:00.000Z`; // Sat 18:00 GMT+3
  const parentStartTime = `${saturday}T12:00:00.000Z`; // Sat 15:00 GMT+3

  beforeEach(() => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      startTimesByParentIds: new Map([
        [testProgramItem.parentId, parentStartTime],
      ]),
    });
  });

  test("getLotterySignupStartTime uses parent start time", () => {
    const programItem = { ...testProgramItem, startTime: ownStartTime };
    const signupStartTime = getLotterySignupStartTime(programItem);
    // preSignupStart (4h) before parent start time, not own start time
    expect(signupStartTime.toISOString()).toEqual(`${saturday}T08:00:00.000Z`);
  });

  test("getLotteryRunTime uses parent start time", () => {
    const programItem = { ...testProgramItem, startTime: ownStartTime };
    expect(getLotteryRunTime(programItem)).toEqual(parentStartTime);
  });

  test("getLotteryRunTime truncates its own start time to the minute without an override", () => {
    const programItem = {
      ...testProgramItem,
      parentId: "parent-without-override",
      startTime: `${saturday}T15:00:30.000Z`,
    };
    expect(getLotteryRunTime(programItem)).toEqual(ownStartTime);
  });

  test("getLotterySignupEndTime uses parent start time", () => {
    const programItem = { ...testProgramItem, startTime: ownStartTime };
    const signupEndTime = getLotterySignupEndTime(programItem);
    // directSignupPhaseStart (2h) before parent start time, not own start time
    expect(signupEndTime.toISOString()).toEqual(`${saturday}T10:00:00.000Z`);
  });

  // The gap between the two is what makes a sign-up's own stored start time an unsafe
  // substitute for asking the program item: it would answer this in the direction that deletes
  test("getLotterySignupEnded uses parent start time", () => {
    const programItem = { ...testProgramItem, startTime: ownStartTime };
    // The batch was lotteried at 10:00, so an hour later it is over, even though the same
    // arithmetic on the item's own start time says the lottery is still three hours off
    const timeNow = new Date(`${saturday}T11:00:00.000Z`);
    expect(getLotterySignupEnded(programItem, timeNow)).toEqual(true);
  });

  test("getDirectSignupStartTime uses parent start time", () => {
    const programItem = { ...testProgramItem, startTime: ownStartTime };
    const signupStartTime = getDirectSignupStartTime(programItem);
    // directSignupPhaseStart (2h) before parent start time, plus phaseGap (15min)
    expect(signupStartTime.toISOString()).toEqual(`${saturday}T10:15:00.000Z`);
  });

  // The gap is measured from the run the batch is gapped from, so the whole batch waits it
  // out together rather than each sub-session waiting one out at its own hour
  test("getPhaseGapInProgress uses parent start time", () => {
    const programItem = { ...testProgramItem, startTime: ownStartTime };
    // Direct sign-up opens at 10:15, so the gap runs from 10:01
    const duringBatchPhaseGap = new Date(`${saturday}T10:05:00.000Z`);
    expect(getPhaseGapInProgress(programItem, duringBatchPhaseGap)).toEqual(
      true,
    );
  });

  test("getPhaseGapInProgress is over at the own start time's phase gap", () => {
    const programItem = { ...testProgramItem, startTime: ownStartTime };
    // Where the gap would fall if the own start time drove it, three hours after the batch
    // opened direct sign-up
    const timeNow = new Date(`${saturday}T13:05:00.000Z`);
    expect(getPhaseGapInProgress(programItem, timeNow)).toEqual(false);
  });

  // Direct sign-up opens with the batch but closes when the program item itself starts
  test("direct sign-up runs from the parent start time to the own start time", () => {
    const programItem = { ...testProgramItem, startTime: ownStartTime };
    const batchDirectSignupStart = new Date(`${saturday}T10:15:00.000Z`);
    expect(
      getDirectSignupInProgress(programItem, batchDirectSignupStart),
    ).toEqual(true);
    expect(getDirectSignupEnded(programItem, batchDirectSignupStart)).toEqual(
      false,
    );

    const afterOwnStartTime = addMinutes(new Date(ownStartTime), 1);
    expect(getDirectSignupInProgress(programItem, afterOwnStartTime)).toEqual(
      false,
    );
    expect(getDirectSignupEnded(programItem, afterOwnStartTime)).toEqual(true);
  });

  // The current event opens every lottery sign-up at one configured instant, which leaves the
  // parent override deciding only when the batch's lottery sign-up closes
  test("a fixed lottery sign-up time is used over the parent start time", () => {
    const fixedLotterySignupTime = `${saturday}T05:00:00.000Z`;
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      fixedLotterySignupTime,
      startTimesByParentIds: new Map([
        [testProgramItem.parentId, parentStartTime],
      ]),
    });
    const programItem = { ...testProgramItem, startTime: ownStartTime };
    expect(getLotterySignupStartTime(programItem).toISOString()).toEqual(
      fixedLotterySignupTime,
    );
    // The close still follows the batch
    expect(getLotterySignupEndTime(programItem).toISOString()).toEqual(
      `${saturday}T10:00:00.000Z`,
    );
  });

  test("falls back to own start time when parentId has no override", () => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      startTimesByParentIds: new Map(),
    });
    const programItem = { ...testProgramItem, startTime: ownStartTime };
    const signupEndTime = getLotterySignupEndTime(programItem);
    // directSignupPhaseStart (2h) before own start time
    expect(signupEndTime.toISOString()).toEqual(`${saturday}T13:00:00.000Z`);
  });
});

describe("Direct sign-up with sign-up windows", () => {
  const testLarp = { ...testProgramItem, programType: ProgramType.LARP };
  const testLarp2 = { ...testProgramItem2, programType: ProgramType.LARP };

  const assertSignupTime = (startTime: string, signupTime: string): void => {
    const signupStartTime = getDirectSignupStartTime({
      ...testLarp,
      startTime,
    });
    const signupStartTime2 = getDirectSignupStartTime({
      ...testLarp2,
      startTime,
    });

    expect(signupStartTime.toISOString()).toEqual(signupTime);
    expect(signupStartTime2.toISOString()).toEqual(signupTime);
  };

  test.each([
    {
      case: "Larp starting at Fri 15:00 should have sign-up starting at Fri 15:00",
      startTime: `${friday}T12:00:00.000Z`,
      signupTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "Larp starting at Fri 16:00 should have sign-up starting at Fri 15:00",
      startTime: `${friday}T13:00:00.000Z`,
      signupTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "Larp starting at Fri 17:00 should have sign-up starting at Fri 15:00",
      startTime: `${friday}T14:00:00.000Z`,
      signupTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "Larp starting at Fri 18:00 should have sign-up starting at Fri 15:00",
      startTime: `${friday}T15:00:00.000Z`,
      signupTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "Larp starting at Fri 19:00 should have sign-up starting at Fri 15:00",
      startTime: `${friday}T16:00:00.000Z`,
      signupTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "Larp starting at Fri 20:00 should have sign-up starting at Fri 15:00",
      startTime: `${friday}T17:00:00.000Z`,
      signupTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "Larp starting at Sat 20:00 should have sign-up starting at Sat 11:00",
      startTime: `${saturday}T17:00:00.000Z`,
      signupTime: `${saturday}T08:00:00.000Z`,
    },
    {
      case: "Larp starting at Sun 12:00 should have sign-up starting at Sat 15:00",
      startTime: `${sunday}T09:00:00.000Z`,
      signupTime: `${saturday}T12:00:00.000Z`,
    },
  ])("$case", ({ startTime, signupTime }) => {
    assertSignupTime(startTime, signupTime);
  });

  test("Larp starting outside every direct sign-up window should have direct sign-up starting at the event start", () => {
    // Mon 01:00 GMT+3, after the last window closes
    assertSignupTime(
      `${sunday}T22:00:00.000Z`,
      new Date(baseEventConfig.eventStartTime).toISOString(),
    );
  });

  test("A program type without direct sign-up windows should have direct sign-up starting at the event start", () => {
    const signupStartTime = getDirectSignupStartTime({
      ...testProgramItem,
      programType: ProgramType.TOURNAMENT,
      startTime: `${saturday}T17:00:00.000Z`,
    });
    expect(signupStartTime.toISOString()).toEqual(
      new Date(baseEventConfig.eventStartTime).toISOString(),
    );
  });
});

describe("Direct sign-up with rolling sign-up", () => {
  const testWorkshop = {
    ...testProgramItem,
    programType: ProgramType.WORKSHOP,
  };
  const testWorkshop2 = {
    ...testProgramItem2,
    programType: ProgramType.WORKSHOP,
  };

  const assertSignupTime = (startTime: string, signupTime: string): void => {
    const signupStartTime = getDirectSignupStartTime({
      ...testWorkshop,
      startTime,
    });
    const signupStartTime2 = getDirectSignupStartTime({
      ...testWorkshop2,
      startTime,
    });

    expect(signupStartTime.toISOString()).toEqual(signupTime);
    expect(signupStartTime2.toISOString()).toEqual(signupTime);
  };

  test.each([
    {
      case: "Workshop starting at Fri 15:00 should have sign-up starting at Fri 15:00",
      startTime: `${friday}T12:00:00.000Z`,
      signupTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "Workshop starting at Fri 16:00 should have sign-up starting at Fri 15:00",
      startTime: `${friday}T13:00:00.000Z`,
      signupTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "Workshop starting at Fri 17:00 should have sign-up starting at Fri 15:00",
      startTime: `${friday}T14:00:00.000Z`,
      signupTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "Workshop starting at Fri 18:00 should have sign-up starting at Fri 15:00",
      startTime: `${friday}T15:00:00.000Z`,
      signupTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "Workshop starting at Fri 19:00 should have sign-up starting at Fri 15:00",
      startTime: `${friday}T16:00:00.000Z`,
      signupTime: `${friday}T12:00:00.000Z`,
    },
    {
      case: "Workshop starting at Fri 20:00 should have sign-up starting at Fri 16:00",
      startTime: `${friday}T17:00:00.000Z`,
      signupTime: `${friday}T13:00:00.000Z`,
    },
    {
      case: "Workshop starting at Sat 11:00 should have sign-up starting at Fri 18:00",
      startTime: `${saturday}T08:00:00.000Z`,
      signupTime: `${friday}T15:00:00.000Z`,
    },
    {
      case: "Workshop starting at Sat 12:00 should have sign-up starting at Sat 08:00",
      startTime: `${saturday}T09:00:00.000Z`,
      signupTime: `${saturday}T05:00:00.000Z`,
    },
    {
      case: "Workshop starting at Sat 11:15 should have sign-up starting at Fri 18:00, not 18:15",
      startTime: `${saturday}T08:15:00.000Z`,
      signupTime: `${friday}T15:00:00.000Z`,
    },
    {
      case: "Workshop starting at Sat 20:00 should have sign-up starting at Sat 16:00",
      startTime: `${saturday}T17:00:00.000Z`,
      signupTime: `${saturday}T13:00:00.000Z`,
    },
    {
      case: "Workshop starting at Sun 11:00 should have sign-up starting at Sat 18:00",
      startTime: `${sunday}T08:00:00.000Z`,
      signupTime: `${saturday}T15:00:00.000Z`,
    },
  ])("$case", ({ startTime, signupTime }) => {
    assertSignupTime(startTime, signupTime);
  });

  test("Workshop starting at Sat 11:00 should have direct sign-up starting at Sat 07:00 without the previous evening opening", () => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      enableRollingDirectSignupPreviousDay: false,
    });
    assertSignupTime(`${saturday}T08:00:00.000Z`, `${saturday}T04:00:00.000Z`);
  });
});

// The event start time can be pulled forward to open the lottery, so an event
// that does that configures the earliest direct sign-up time separately
describe("Rolling direct sign-up with a configured earliest start time", () => {
  const testWorkshop = {
    ...testProgramItem,
    programType: ProgramType.WORKSHOP,
  };

  const mockEarliestStartTime = (earliestStartTime: string): void => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      rollingDirectSignupEarliestStartTime: earliestStartTime,
    });
  };

  const assertSignupTime = (startTime: string, signupTime: string): void => {
    const signupStartTime = getDirectSignupStartTime({
      ...testWorkshop,
      startTime,
    });

    expect(signupStartTime.toISOString()).toEqual(signupTime);
  };

  test.each([
    {
      case: "Workshop starting at Fri 20:00 should have sign-up starting at Fri 18:00, not 16:00",
      earliestStartTime: `${friday}T15:00:00Z`, // Fri 18:00
      startTime: `${friday}T17:00:00.000Z`,
      signupTime: `${friday}T15:00:00.000Z`,
    },
    {
      case: "Workshop starting at Fri 23:00 should have sign-up starting at Fri 19:00",
      earliestStartTime: `${friday}T15:00:00Z`, // Fri 18:00
      startTime: `${friday}T20:00:00.000Z`,
      signupTime: `${friday}T16:00:00.000Z`,
    },
    {
      case: "Workshop starting at Sat 11:00 should have sign-up starting at Fri 18:00",
      earliestStartTime: `${friday}T15:00:00Z`, // Fri 18:00
      startTime: `${saturday}T08:00:00.000Z`,
      signupTime: `${friday}T15:00:00.000Z`,
    },
    {
      case: "Workshop starting at Sat 11:00 should have sign-up starting at Fri 20:00 when the previous evening is too early",
      earliestStartTime: `${friday}T17:00:00Z`, // Fri 20:00
      startTime: `${saturday}T08:00:00.000Z`,
      signupTime: `${friday}T17:00:00.000Z`,
    },
    {
      case: "Workshop starting at Fri 18:00 should have sign-up starting at the event start when the earliest start time is before it",
      earliestStartTime: `${friday}T09:00:00Z`, // Fri 12:00, before the event start
      startTime: `${friday}T15:00:00.000Z`,
      signupTime: `${friday}T12:00:00.000Z`,
    },
  ])("$case", ({ earliestStartTime, startTime, signupTime }) => {
    mockEarliestStartTime(earliestStartTime);
    assertSignupTime(startTime, signupTime);
  });
});

// The "open the previous evening at a fixed hour" path has to land on the same
// wall-clock hour whether the previous day was 23, 24 or 25 hours long
describe("Sign-up times across DST transitions", () => {
  const testWorkshop = {
    ...testProgramItem,
    programType: ProgramType.WORKSHOP,
  };

  beforeEach(() => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      eventStartTime: "2026-03-01T12:00:00Z",
      fixedLotterySignupTime: null,
      enableRollingDirectSignupPreviousDay: true,
      twoPhaseSignupProgramTypes: [ProgramType.TABLETOP_RPG],
      rollingDirectSignupProgramTypes: [ProgramType.WORKSHOP],
    });
  });

  test("lottery sign-up opens at 22:00 the evening before a spring-forward day", () => {
    // Mon 30.3. 05:00 GMT+3, the day after clocks jumped forward
    const programItem = {
      ...testProgramItem,
      startTime: "2026-03-30T02:00:00.000Z",
    };
    const signupStartTime = getLotterySignupStartTime(programItem);
    // Sun 29.3. 22:00 GMT+3, on a day that was only 23 hours long
    expect(signupStartTime.toISOString()).toEqual("2026-03-29T19:00:00.000Z");
  });

  test("lottery sign-up opens at 22:00 the evening before a fall-back day", () => {
    // Mon 26.10. 05:00 GMT+2, the day after clocks fell back
    const programItem = {
      ...testProgramItem,
      startTime: "2026-10-26T03:00:00.000Z",
    };
    const signupStartTime = getLotterySignupStartTime(programItem);
    // Sun 25.10. 22:00 GMT+2, on a day that was 25 hours long
    expect(signupStartTime.toISOString()).toEqual("2026-10-25T20:00:00.000Z");
  });

  test("rolling direct sign-up opens at 18:00 the evening before a spring-forward day", () => {
    // Mon 30.3. 09:00 GMT+3
    const programItem = {
      ...testWorkshop,
      startTime: "2026-03-30T06:00:00.000Z",
    };
    const signupStartTime = getDirectSignupStartTime(programItem);
    // Sun 29.3. 18:00 GMT+3
    expect(signupStartTime.toISOString()).toEqual("2026-03-29T15:00:00.000Z");
  });

  // The day before a spring-forward is only 23 hours long, so stepping back a
  // fixed 24 hours from just after midnight lands on the day before the one meant
  test("rolling direct sign-up opens the previous evening for a just-after-midnight start", () => {
    // Mon 30.3. 00:30 GMT+3
    const programItem = {
      ...testWorkshop,
      startTime: "2026-03-29T21:30:00.000Z",
    };
    const signupStartTime = getDirectSignupStartTime(programItem);
    // Sun 29.3. 18:00 GMT+3, not Sat 28.3.
    expect(signupStartTime.toISOString()).toEqual("2026-03-29T15:00:00.000Z");
  });

  test("rolling direct sign-up opens at 18:00 the evening before a fall-back day", () => {
    // Mon 26.10. 09:00 GMT+2
    const programItem = {
      ...testWorkshop,
      startTime: "2026-10-26T07:00:00.000Z",
    };
    const signupStartTime = getDirectSignupStartTime(programItem);
    // Sun 25.10. 18:00 GMT+2
    expect(signupStartTime.toISOString()).toEqual("2026-10-25T16:00:00.000Z");
  });
});

describe("Relative lottery sign-up state", () => {
  const startTime = `${saturday}T12:00:00.000Z`;
  const programItem = { ...testProgramItem, startTime };

  test("Lottery sign-up not yet started", () => {
    const { preSignupStart } = eventConfig.get();
    const timeNow = subMinutes(new Date(startTime), preSignupStart + 1);
    const lotterySignupNotStarted = getLotterySignupNotStarted(
      programItem,
      timeNow,
    );
    expect(lotterySignupNotStarted).toEqual(true);
  });

  test("Lottery sign-up started", () => {
    const { preSignupStart } = eventConfig.get();
    const timeNow = subMinutes(new Date(startTime), preSignupStart);
    const lotterySignupNotStarted = getLotterySignupNotStarted(
      programItem,
      timeNow,
    );
    expect(lotterySignupNotStarted).toEqual(false);
  });

  test("Lottery sign-up not in progress yet", () => {
    const { preSignupStart } = eventConfig.get();
    const timeNow = subMinutes(new Date(startTime), preSignupStart + 1);
    const lotterySignupInProgress = getLotterySignupInProgress(
      programItem,
      timeNow,
    );
    expect(lotterySignupInProgress).toEqual(false);
  });

  test("Lottery sign-up in progress, lower limit", () => {
    const { preSignupStart } = eventConfig.get();
    const timeNow = subMinutes(new Date(startTime), preSignupStart);
    const lotterySignupInProgress = getLotterySignupInProgress(
      programItem,
      timeNow,
    );
    expect(lotterySignupInProgress).toEqual(true);
  });

  test("Lottery sign-up in progress, upper limit", () => {
    const { directSignupPhaseStart } = eventConfig.get();
    const timeNow = subMinutes(new Date(startTime), directSignupPhaseStart);
    const lotterySignupInProgress = getLotterySignupInProgress(
      programItem,
      timeNow,
    );
    expect(lotterySignupInProgress).toEqual(true);
  });

  test("Lottery sign-up ended", () => {
    const { directSignupPhaseStart } = eventConfig.get();
    const timeNow = subMinutes(new Date(startTime), directSignupPhaseStart - 1);
    const lotterySignupInProgress = getLotterySignupInProgress(
      programItem,
      timeNow,
    );
    expect(lotterySignupInProgress).toEqual(false);
  });
});

describe("Relative direct sign-up state", () => {
  const programItem = {
    ...testProgramItem,
    startTime: `${saturday}T12:00:00.000Z`,
  };

  test("Direct sign-up not in progress yet", () => {
    const { directSignupPhaseStart, phaseGap } = eventConfig.get();
    const timeNow = subMinutes(
      new Date(programItem.startTime),
      directSignupPhaseStart - phaseGap + 1,
    );
    const directSignupInProgress = getDirectSignupInProgress(
      programItem,
      timeNow,
    );
    expect(directSignupInProgress).toEqual(false);
  });

  test("Direct sign-up in progress, lower limit", () => {
    const { directSignupPhaseStart, phaseGap } = eventConfig.get();
    const timeNow = subMinutes(
      new Date(programItem.startTime),
      directSignupPhaseStart - phaseGap,
    );
    const directSignupInProgress = getDirectSignupInProgress(
      programItem,
      timeNow,
    );
    expect(directSignupInProgress).toEqual(true);
  });

  test("Direct sign-up in progress, upper limit", () => {
    const timeNow = new Date(programItem.startTime);
    const directSignupInProgress = getDirectSignupInProgress(
      programItem,
      timeNow,
    );
    expect(directSignupInProgress).toEqual(true);
  });

  test("Direct sign-up not in progress anymore", () => {
    const timeNow = addMinutes(new Date(programItem.startTime), 1);
    const directSignupInProgress = getDirectSignupInProgress(
      programItem,
      timeNow,
    );
    expect(directSignupInProgress).toEqual(false);
  });

  test("Direct sign-up ended", () => {
    const timeNow = addMinutes(new Date(programItem.startTime), 1);
    const directSignupEnded = getDirectSignupEnded(programItem, timeNow);
    expect(directSignupEnded).toEqual(true);
  });

  test("Direct sign-up not ended", () => {
    const timeNow = new Date(programItem.startTime);
    const directSignupEnded = getDirectSignupEnded(programItem, timeNow);
    expect(directSignupEnded).toEqual(false);
  });
});

// The pause between a lottery closing and its direct sign-up opening. It belongs to the lottery,
// so a program item on any other schedule has none - and neither does an early slot, whose gap
// is clamped away along with the lottery it would have followed.
describe("Phase gap", () => {
  const { directSignupPhaseStart, phaseGap } = baseEventConfig;

  // Sat 15:00 GMT+3: lottery sign-up closes at 10:00Z, direct sign-up opens at 10:15Z
  const startTime = `${saturday}T12:00:00.000Z`;
  const programItem = { ...testProgramItem, startTime };
  const lotterySignupEndTime = subMinutes(
    new Date(startTime),
    directSignupPhaseStart,
  );

  test("Direct sign-up opens 'phaseGap' after lottery sign-up closes", () => {
    const gap = differenceInMinutes(
      getDirectSignupStartTime(programItem),
      getLotterySignupEndTime(programItem),
    );
    expect(gap).toEqual(phaseGap);
  });

  test("A batched program item's gap is measured from its parent start time", () => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      startTimesByParentIds: new Map([[testProgramItem.parentId, startTime]]),
    });
    // Starts three hours after the batch it is lotteried in
    const batched = {
      ...testProgramItem,
      startTime: `${saturday}T15:00:00.000Z`,
    };

    const gap = differenceInMinutes(
      getDirectSignupStartTime(batched),
      getLotterySignupEndTime(batched),
    );
    expect(gap).toEqual(phaseGap);
  });

  test("Not in progress at the moment lottery sign-up closes, since the run is still ahead", () => {
    expect(getPhaseGapInProgress(programItem, lotterySignupEndTime)).toEqual(
      false,
    );
  });

  test("In progress a minute after lottery sign-up closes", () => {
    const timeNow = addMinutes(lotterySignupEndTime, 1);
    expect(getPhaseGapInProgress(programItem, timeNow)).toEqual(true);
  });

  test("In progress until the minute before direct sign-up opens", () => {
    const timeNow = addMinutes(lotterySignupEndTime, phaseGap - 1);
    expect(getPhaseGapInProgress(programItem, timeNow)).toEqual(true);
  });

  test("Not in progress once direct sign-up has opened", () => {
    const timeNow = addMinutes(lotterySignupEndTime, phaseGap);
    expect(getPhaseGapInProgress(programItem, timeNow)).toEqual(false);
  });

  test("A rolling direct sign-up program item never has one", () => {
    const workshop = { ...programItem, programType: ProgramType.WORKSHOP };
    const timeNow = subMinutes(getDirectSignupStartTime(workshop), 1);
    expect(getPhaseGapInProgress(workshop, timeNow)).toEqual(false);
  });

  test("A windowed direct sign-up program item never has one", () => {
    const larp = { ...programItem, programType: ProgramType.LARP };
    const timeNow = subMinutes(getDirectSignupStartTime(larp), 1);
    expect(getPhaseGapInProgress(larp, timeNow)).toEqual(false);
  });

  test("An always open program item never has one", () => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      directSignupAlwaysOpenIds: [testProgramItem.programItemId],
    });
    const timeNow = subMinutes(getDirectSignupStartTime(programItem), 1);
    expect(getPhaseGapInProgress(programItem, timeNow)).toEqual(false);
  });

  // A schedule can land on the same instant the gap would end without there being a gap at all.
  // These three do, so nothing about them may be read off the arithmetic alone.
  describe("Sign-up opening where a gap would have ended", () => {
    // Its lottery would close at 11:45, a phase gap short of the 12:00 event start
    const collidingStartTime = `${friday}T13:45:00.000Z`;
    const timeNow = new Date(`${friday}T11:50:00.000Z`);

    test("A rolling program item clamped to the event start has none", () => {
      const workshop = {
        ...testProgramItem,
        programType: ProgramType.WORKSHOP,
        startTime: collidingStartTime,
      };

      expect(getDirectSignupStartTime(workshop).toISOString()).toEqual(
        `${friday}T12:00:00.000Z`,
      );
      expect(getPhaseGapInProgress(workshop, timeNow)).toEqual(false);
    });

    test("A windowed program item opening with its window has none", () => {
      const larp = {
        ...testProgramItem,
        programType: ProgramType.LARP,
        startTime: collidingStartTime,
      };

      expect(getDirectSignupStartTime(larp).toISOString()).toEqual(
        `${friday}T12:00:00.000Z`,
      );
      expect(getPhaseGapInProgress(larp, timeNow)).toEqual(false);
    });

    test("An early slot whose gap was clamped away has none", () => {
      const earlyItem = {
        ...testProgramItem,
        startTime: collidingStartTime,
      };

      expect(tooEarlyForLotterySignup(earlyItem)).toEqual(true);
      expect(getPhaseGapInProgress(earlyItem, timeNow)).toEqual(false);
    });
  });

  test("An early slot has none, since its direct sign-up opens with the event", () => {
    // Fri 17:00 GMT+3, whose lottery would close at the moment the doors open
    const earlyItem = {
      ...testProgramItem,
      startTime: `${friday}T14:00:00.000Z`,
    };
    const timeNow = subMinutes(new Date(baseEventConfig.eventStartTime), 1);

    expect(getDirectSignupStartTime(earlyItem).toISOString()).toEqual(
      `${friday}T12:00:00.000Z`,
    );
    expect(getPhaseGapInProgress(earlyItem, timeNow)).toEqual(false);
  });
});

// A start time that cannot be parsed makes every time derived from it invalid,
// and an invalid date compares false against everything. Each predicate has to
// land on the closed side of that, or the UI offers a sign-up the server will
// reject.
describe("Sign-up state when the start time cannot be resolved", () => {
  const programItem = { ...testProgramItem, startTime: "not a time" };
  const timeNow = new Date(`${saturday}T12:00:00.000Z`);

  test("Lottery sign-up reads as not started", () => {
    expect(getLotterySignupStartTime(programItem).getTime()).toBeNaN();
    expect(getLotterySignupNotStarted(programItem, timeNow)).toEqual(true);
  });

  test("Lottery sign-up reads as not in progress", () => {
    expect(getLotterySignupInProgress(programItem, timeNow)).toEqual(false);
  });

  test("Lottery sign-up reads as ended, so nothing automatic removes its sign-ups", () => {
    expect(getLotterySignupEnded(programItem, timeNow)).toEqual(true);
  });

  test("Direct sign-up reads as ended", () => {
    expect(getDirectSignupEndTime(programItem).getTime()).toBeNaN();
    expect(getDirectSignupEnded(programItem, timeNow)).toEqual(true);
  });

  test("Direct sign-up reads as not in progress", () => {
    expect(getDirectSignupInProgress(programItem, timeNow)).toEqual(false);
  });

  test("Phase gap reads as not in progress", () => {
    expect(getPhaseGapInProgress(programItem, timeNow)).toEqual(false);
  });

  test("An unresolvable time is never clamped to a real one", () => {
    // The clamps would otherwise hand back the event start time, which opens
    // sign-up for an item whose own start time is unknown
    expect(getDirectSignupStartTime(programItem).getTime()).toBeNaN();
  });
});

// A program item carries `lotteryRanForStartTime` from the moment its lottery runs, and from
// the moment the programme shows it already holding sign-ups. Whether a lottery is still coming
// for it decides both which sign-up it offers and, once the answer is no, that direct sign-up
// stays open rather than closing against a schedule the item no longer follows.
describe("Program items no lottery will take", () => {
  // Sat 17:00 GMT+3: lottery at 14:00, direct sign-up from 14:15
  const startTime = `${saturday}T14:00:00.000Z`;
  // Where it stood when its lottery ran, which is what the mark records
  const lotteriedAtStartTime = startTime;
  const duringPhaseGap = new Date(`${saturday}T12:05:00.000Z`);
  const afterPhaseGap = new Date(`${saturday}T12:15:00.000Z`);
  const beforeLottery = new Date(`${saturday}T11:00:00.000Z`);

  const programItem = { ...testProgramItem, startTime };

  test("An unmarked program item still has its lottery ahead of it", () => {
    expect(lotteryRanForProgramItem(programItem)).toEqual(false);
    expect(willNotBeLotteried(programItem)).toEqual(false);
    expect(getDirectSignupStarted(programItem, beforeLottery)).toEqual(false);
  });

  test("A program item lotteried where it stands waits out the phase gap", () => {
    // The mark every lotteried program item carries must not open its direct sign-up early
    const lotteried = { ...programItem, lotteryRanForStartTime: startTime };

    expect(lotteryRanForProgramItem(lotteried)).toEqual(true);
    expect(willNotBeLotteried(lotteried)).toEqual(false);
    expect(getDirectSignupStarted(lotteried, duringPhaseGap)).toEqual(false);
    expect(getPhaseGapInProgress(lotteried, duringPhaseGap)).toEqual(true);
    expect(getDirectSignupStarted(lotteried, afterPhaseGap)).toEqual(true);
  });

  test("A program item recorded as passed over keeps its direct sign-up open", () => {
    // It held sign-ups when it became a lottery program item, so its sign-up has been open -
    // and stays open, including across the phase gap of a lottery that never runs for it
    const passedOver = { ...programItem, passedOverForLottery: true };

    expect(willNotBeLotteried(passedOver)).toEqual(true);
    expect(hasLotteryAlreadyRun(passedOver)).toEqual(false);
    expect(getDirectSignupStarted(passedOver, beforeLottery)).toEqual(true);
    expect(getDirectSignupInProgress(passedOver, beforeLottery)).toEqual(true);
    expect(getDirectSignupStarted(passedOver, duringPhaseGap)).toEqual(true);
    expect(getPhaseGapInProgress(passedOver, duringPhaseGap)).toEqual(false);
    expect(getDirectSignupStarted(passedOver, afterPhaseGap)).toEqual(true);
  });

  test("An early run does not make the program items it marked look passed over", () => {
    // A run before the sign-up window shuts writes the same mark a normal run does, and that
    // must not read as "it already had sign-ups"
    const lotteriedEarly = {
      ...programItem,
      lotteryRanForStartTime: startTime,
    };

    expect(willNotBeLotteried(lotteriedEarly)).toEqual(false);
    expect(getDirectSignupStarted(lotteriedEarly, beforeLottery)).toEqual(
      false,
    );
  });

  test("A program item that moved after its lottery is never in another one", () => {
    // Lotteried at 17:00 and moved to 21:00, whose own lottery has not run yet
    const moved = {
      ...programItem,
      startTime: `${saturday}T18:00:00.000Z`,
      lotteryRanForStartTime: lotteriedAtStartTime,
    };

    expect(willNotBeLotteried(moved)).toEqual(true);
    expect(hasLotteryAlreadyRun(moved)).toEqual(true);
  });

  test("Direct sign-up does not close again when a lotteried program item moves", () => {
    const moved = {
      ...programItem,
      startTime: `${saturday}T18:00:00.000Z`,
      lotteryRanForStartTime: lotteriedAtStartTime,
    };

    // The new slot's own schedule would not open sign-up until 16:15
    expect(getDirectSignupStartTime(moved).toISOString()).toEqual(
      `${saturday}T16:15:00.000Z`,
    );
    expect(getDirectSignupStarted(moved, afterPhaseGap)).toEqual(true);
    expect(getDirectSignupInProgress(moved, afterPhaseGap)).toEqual(true);
    // And nothing is being decided for it, so the new slot's gap is not announced
    expect(
      getPhaseGapInProgress(moved, new Date(`${saturday}T16:05:00.000Z`)),
    ).toEqual(false);
  });

  test("Direct sign-up still ends when the program item starts", () => {
    const moved = {
      ...programItem,
      startTime: `${saturday}T18:00:00.000Z`,
      lotteryRanForStartTime: lotteriedAtStartTime,
    };
    const afterStart = new Date(`${saturday}T18:01:00.000Z`);

    expect(getDirectSignupStarted(moved, afterStart)).toEqual(true);
    expect(getDirectSignupInProgress(moved, afterStart)).toEqual(false);
  });

  test("A batched program item that moved after its lottery is never in another one", () => {
    // Items under a parent are lotteried as one batch at the parent's time, so that time is
    // the same before and after a move and cannot say whether one happened
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      startTimesByParentIds: new Map([
        [testProgramItem.parentId, `${saturday}T11:00:00.000Z`],
      ]),
    });

    const moved = {
      ...programItem,
      startTime: `${saturday}T18:00:00.000Z`,
      lotteryRanForStartTime: startTime,
    };

    expect(hasLotteryAlreadyRun(moved)).toEqual(true);
    expect(willNotBeLotteried(moved)).toEqual(true);
  });

  test("A batched program item still in its slot has a lottery ahead of it", () => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      startTimesByParentIds: new Map([
        [testProgramItem.parentId, `${saturday}T11:00:00.000Z`],
      ]),
    });

    const lotteried = { ...programItem, lotteryRanForStartTime: startTime };

    expect(hasLotteryAlreadyRun(lotteried)).toEqual(false);
  });
});

// The single comparison behind the lottery mark and the run's start time filtering, so the
// parent override is applied the same way wherever "does this run at that time" is asked
describe("isSameStartTime", () => {
  const parentId = "test-parent-id";
  const ownStartTime = `${friday}T14:00:00.000Z`;
  const parentStartTime = `${friday}T12:00:00.000Z`;

  test("compares the own start time when there is no parent", () => {
    expect(isSameStartTime(ownStartTime, ownStartTime, undefined)).toEqual(
      true,
    );
    expect(isSameStartTime(ownStartTime, parentStartTime, undefined)).toEqual(
      false,
    );
  });

  test("compares the parent start time when the parent has an override", () => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      startTimesByParentIds: new Map([[parentId, parentStartTime]]),
    });

    expect(isSameStartTime(ownStartTime, parentStartTime, parentId)).toEqual(
      true,
    );
    expect(isSameStartTime(ownStartTime, ownStartTime, parentId)).toEqual(
      false,
    );
  });

  test("falls back to the own start time when the parent has no override", () => {
    vi.spyOn(eventConfig, "get").mockReturnValue({
      ...baseEventConfig,
      startTimesByParentIds: new Map(),
    });

    expect(isSameStartTime(ownStartTime, ownStartTime, parentId)).toEqual(true);
  });

  test("ignores sub-minute differences, since a configured time carries no milliseconds", () => {
    expect(
      isSameStartTime(ownStartTime, `${friday}T14:00:30.000Z`, undefined),
    ).toEqual(true);
  });

  test("is false when either time cannot be read", () => {
    expect(isSameStartTime("not a time", ownStartTime, undefined)).toEqual(
      false,
    );
    expect(isSameStartTime(ownStartTime, "not a time", undefined)).toEqual(
      false,
    );
  });
});

describe("getLotterySignupEnded", () => {
  // Sat 15:00 GMT+3, so its lottery sign-up closes at 13:00 GMT+3
  const startTime = `${saturday}T12:00:00.000Z`;
  const programItem = { ...testProgramItem, startTime };
  const lotterySignupEndTime = getLotterySignupEndTime(programItem);

  test("Not ended a minute before the lottery", () => {
    expect(
      getLotterySignupEnded(programItem, subMinutes(lotterySignupEndTime, 1)),
    ).toEqual(false);
  });

  test("Ended at the moment the lottery decides the start time", () => {
    expect(getLotterySignupEnded(programItem, lotterySignupEndTime)).toEqual(
      true,
    );
  });

  test("Ended a minute after the lottery", () => {
    expect(
      getLotterySignupEnded(programItem, addMinutes(lotterySignupEndTime, 1)),
    ).toEqual(true);
  });
});
