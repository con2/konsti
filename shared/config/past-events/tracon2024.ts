import {
  AssignmentAlgorithm,
  EntryConditionText,
  EventConfig,
  EventName,
  EventSignupStrategy,
  LoginProvider,
  RemoveLotterySignupsStrategy,
} from "shared/config/eventConfigTypes";
import { Language, ProgramType } from "shared/types/models/programItem";

// Event days
const friday = "2024-09-06";
const saturday = "2024-09-07";
// const sunday = "2024-09-07";

export const eventConfig: Partial<EventConfig> = {
  // Event info
  eventName: EventName.TRACON,
  eventYear: "2024",

  // Event settings
  assignmentAlgorithm: AssignmentAlgorithm.RANDOM,
  enableGroups: true,
  removeLotterySignupsStrategy: RemoveLotterySignupsStrategy.NONE,

  activeProgramTypes: [
    ProgramType.TABLETOP_RPG,
    ProgramType.LARP,
    ProgramType.FLEAMARKET,
  ],

  activeLanguages: [Language.FINNISH, Language.ENGLISH],

  twoPhaseSignupProgramTypes: [ProgramType.FLEAMARKET],

  // Event start at 15:00 GMT+3 but lottery sign-ups start at 08:00 GMT+3
  eventStartTime: `${friday}T05:00:00Z`, // Fri 08:00 GMT+3

  directSignupWindows: {},

  rollingDirectSignupProgramTypes: [ProgramType.TABLETOP_RPG, ProgramType.LARP],
  enableRollingDirectSignupPreviousDay: false,

  hideParticipantListProgramTypes: [ProgramType.FLEAMARKET],

  // These program items have their sign-up always open even if sign-up mode is set to lottery
  directSignupAlwaysOpenIds: [],

  // Add these to Konsti under 'other' program type
  addToKonstiOther: [],

  // These program items have hand picked revolving door status
  addRevolvingDoorIds: [],

  // These program items are imported to Konsti but don't have Konsti sign-up
  noKonstiSignupIds: [],

  signupQuestions: [],

  tournamentSignupQuestion: null,

  tournamentSignupQuestionExcludeIds: [],

  entryConditions: [
    {
      conditionText: EntryConditionText.K16,
      programItemIds: [
        "alien-evac", // ALIEN: EVAC
        "alien-fallout", // ALIEN: Fallout
        "kriisitunturi", // Kriisitunturi
        "murheen-valama-vankila", // Murheen valama vankila
        "seestunturin-salaisuus", // Seestunturin salaisuus
        "ristipisto", // Ristipisto
        "circumstances-zombie-apocalypse-co-op", // Circumstances – Zombie Apocalypse (co-op)
        "circumstances-zombie-apocalypse-pahispelautus", // Circumstances – Zombie Apocalypse (pahispelautus)
        "mita-kellarista-loytyy", // Mitä kellarista löytyy?
        "kusinen-homma", // Kusinen Homma
      ],
    },
    {
      conditionText: EntryConditionText.K18,
      programItemIds: ["varjojen-sisarkunta"], // Varjojen sisarkunta
    },
  ],

  // Two phase sign-up settings
  preSignupStart: 60 * 4, // minutes
  directSignupPhaseStart: 60 * 2, // minutes
  phaseGap: 15, // minutes
  fixedLotterySignupTime: `${friday}T05:00:00Z`, // Fri 08:00 GMT+3

  // Program items with parentId use startTime configured here
  startTimesByParentIds: new Map([
    [
      "kirpputorin-ajanvaraus-perjantai",
      `${friday}T12:00:00Z`, // Fri 15:00 GMT+3
    ],
    [
      "kirpputorin-ajanvaraus-lauantai",
      `${saturday}T06:30:00Z`, // Sat 09:30 GMT+3
    ],
  ]),

  // Default DB values
  defaultSignupStrategy: EventSignupStrategy.LOTTERY_AND_DIRECT,
  defaultLoginProvider: LoginProvider.KOMPASSI,
};
