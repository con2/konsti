import { eventConfig } from "shared/config/eventConfig";
import { ActiveProgramType } from "client/config/clientConfigTypes";

// Program type options for the UI selector: "all" plus the event's active program types
export const getProgramTypeSelectOptions = (): ActiveProgramType[] => [
  "all",
  ...eventConfig.get().activeProgramTypes,
];
