// Reconstructed from the event's statistics datafiles rather than preserved
// from the live event. Some fields may be inferred
// (e.g. eventStartTime from the earliest program-item startTime) or omitted.
import {
  AssignmentAlgorithm,
  EventConfig,
  EventName,
  EventSignupStrategy,
  LoginProvider,
  RemoveLotterySignupsStrategy,
} from "shared/config/eventConfigTypes";
import { Language, ProgramType } from "shared/types/models/programItem";

export const eventConfig: Partial<EventConfig> = {
  // Event info
  eventName: EventName.ROPECON,
  eventYear: "2022",

  // Event settings
  assignmentAlgorithm: AssignmentAlgorithm.RANDOM_PADG,
  enableGroups: true,
  removeLotterySignupsStrategy: RemoveLotterySignupsStrategy.OVERLAP,

  activeProgramTypes: [
    ProgramType.TABLETOP_RPG,
    ProgramType.LARP,
    ProgramType.TOURNAMENT,
  ],

  activeLanguages: [Language.FINNISH],

  twoPhaseSignupProgramTypes: [ProgramType.TABLETOP_RPG],

  eventStartTime: "2022-07-29T12:00:00Z", // Fri 15:00 GMT+3

  directSignupWindows: null,

  directSignupAlwaysOpenIds: [],
  addToKonstiOther: [],
  addRevolvingDoorIds: [],
  noKonstiSignupIds: [],
  signupQuestions: [],
  tournamentSignupQuestion: null,
  tournamentSignupQuestionExcludeIds: [],

  // Default DB values
  defaultSignupStrategy: EventSignupStrategy.LOTTERY_AND_DIRECT,
  defaultLoginProvider: LoginProvider.LOCAL,
};
