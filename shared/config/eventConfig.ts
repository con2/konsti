import { configGetter } from "shared/config/configGetter";
import {
  AssignmentAlgorithm,
  EventConfig,
  EventName,
  EventSignupStrategy,
  LoginProvider,
  RemoveLotterySignupsStrategy,
} from "shared/config/eventConfigTypes";
import {
  Language,
  ProgramType,
  SignupType,
} from "shared/types/models/programItem";

// Event days
const friday = "2027-07-30";
const saturday = "2027-07-31";
const sunday = "2027-08-01";

const loadedEventConfig: EventConfig = {
  // Event info
  eventName: EventName.ROPECON,
  eventYear: "2027",

  // Event settings
  enableRevolvingDoor: true,
  enableTagDropdown: true,
  assignmentAlgorithm: AssignmentAlgorithm.RANDOM_PADG,
  enableGroups: true,
  removeLotterySignupsStrategy: RemoveLotterySignupsStrategy.OVERLAP,
  programGuideUrlFi: "https://ropecon.fi/opas",
  programGuideUrlEn: "https://ropecon.fi/en/guide",

  activeProgramTypes: [
    ProgramType.TABLETOP_RPG,
    ProgramType.LARP,
    ProgramType.WORKSHOP,
    ProgramType.TOURNAMENT,
    ProgramType.OTHER_GAMING,
    ProgramType.OTHER,
  ],

  activeLanguages: [Language.FINNISH, Language.ENGLISH, Language.SWEDISH],

  twoPhaseSignupProgramTypes: [
    ProgramType.TABLETOP_RPG,
    ProgramType.LARP,
    ProgramType.WORKSHOP,
    ProgramType.OTHER_GAMING,
  ],

  eventStartTime: `${friday}T12:00:00Z`, // Fri 15:00 GMT+3
  preConventionWeekSignupStartTime: "2027-07-19T17:00:00Z", // Mon 19.7. 20:00 GMT+3
  mainEventProgramVisibleTime: "2027-07-29T15:00:00Z", // Thu 29.7. 18:00 GMT+3

  directSignupWindows: {
    tournament: [
      // Friday
      {
        signupWindowStart: `${friday}T12:00:00Z`, // Fri 15:00 GMT+3
        signupWindowClose: `${friday}T21:00:00Z`, // Fri 24:00 GMT+3
      },
      // Saturday
      {
        signupWindowStart: `${friday}T15:00:00Z`, // Fri 18:00 GMT+3
        signupWindowClose: `${saturday}T21:00:00Z`, // Sat 24:00 GMT+3
      },
      // Sunday
      {
        signupWindowStart: `${saturday}T15:00:00Z`, // Sat 18:00 GMT+3
        signupWindowClose: `${sunday}T21:00:00Z`, // Sun 24:00 GMT+3
      },
    ],
  },

  rollingDirectSignupProgramTypes: [ProgramType.OTHER],
  enableRollingDirectSignupPreviousDay: true,
  rollingDirectSignupEarliestStartTime: `${friday}T12:00:00Z`, // Fri 15:00 GMT+3

  hideParticipantListProgramTypes: [],

  // These program items have their sign-up always open even if sign-up mode is set to lottery
  directSignupAlwaysOpenIds: [],

  // Add these to Konsti under 'other' program type
  addToKonstiOther: [],

  // These program items have hand picked revolving door status
  addRevolvingDoorIds: [],

  // These program items are imported to Konsti but don't have Konsti sign-up
  noKonstiSignupIds: [],

  // Don't import these program items from Kompassi - this is program item id, not schedule item
  ignoreProgramItemsIds: [],

  signupQuestions: [],

  tournamentSignupQuestion: null,

  tournamentSignupQuestionExcludeIds: [],

  customDetailsProgramItems: {},

  // Require checkbox to be checked before signing up
  entryConditions: [],

  // Two phase sign-up settings
  preSignupStart: 60 * 4, // minutes
  directSignupPhaseStart: 60 * 2, // minutes
  phaseGap: 15, // minutes

  // Use fixed time to open all lottery sign-ups for the whole event
  fixedLotterySignupTime: null,

  // Program items with parentId use startTime configured here
  startTimesByParentIds: new Map(),

  // What sign-up type is set if sign-up type is missing
  defaultSignupType: SignupType.MISSING,

  // Default DB values
  defaultSignupStrategy: EventSignupStrategy.LOTTERY_AND_DIRECT,
  defaultLoginProvider: LoginProvider.LOCAL_KOMPASSI,
};

export const eventConfig = configGetter(loadedEventConfig);
