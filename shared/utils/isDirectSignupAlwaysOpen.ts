import { eventConfig } from "shared/config/eventConfig";
import { ProgramItem } from "shared/types/models/programItem";
import { isPreConventionWeekProgramItem } from "shared/utils/isPreConventionWeekProgramItem";

export const isDirectSignupAlwaysOpen = (programItem: ProgramItem): boolean => {
  const { directSignupAlwaysOpenIds } = eventConfig.get();

  // Pre-convention week program items always use direct sign-up, even if their
  // program type (e.g. RPG) would normally use lottery
  return (
    directSignupAlwaysOpenIds.includes(programItem.programItemId) ||
    isPreConventionWeekProgramItem(programItem)
  );
};
