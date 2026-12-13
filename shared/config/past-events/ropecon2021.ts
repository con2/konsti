// Reconstructed from the event's statistics datafiles rather than preserved
// from the live event. Some fields may be inferred
// (e.g. eventStartTime from the earliest program-item startTime) or omitted.
//
// Ropecon 2021 was a remote / COVID-era convention with direct sign-up only
// (no lottery), so twoPhaseSignupProgramTypes is empty.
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
  eventYear: "2021",

  // Event settings
  // No way to distribute registration codes for the remote convention
  assignmentAlgorithm: AssignmentAlgorithm.PADG,
  enableGroups: true,
  removeLotterySignupsStrategy: RemoveLotterySignupsStrategy.OVERLAP,

  activeProgramTypes: [ProgramType.TABLETOP_RPG, ProgramType.LARP],

  activeLanguages: [Language.FINNISH],

  twoPhaseSignupProgramTypes: [],

  eventStartTime: "2021-07-30T07:00:00Z", // Fri 10:00 GMT+3

  directSignupWindows: null,

  directSignupAlwaysOpenIds: [],
  addToKonstiOther: [],
  addRevolvingDoorIds: [],
  noKonstiSignupIds: [],
  signupQuestions: [],
  tournamentSignupQuestion: null,
  tournamentSignupQuestionExcludeIds: [],

  // Default DB values
  // Remote / COVID-era convention with direct sign-up only (no lottery)
  defaultSignupStrategy: EventSignupStrategy.DIRECT,
  defaultLoginProvider: LoginProvider.LOCAL,
};
