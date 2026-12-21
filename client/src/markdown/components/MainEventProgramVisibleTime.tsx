import { ReactNode } from "react";
import { eventConfig } from "shared/config/eventConfig";
import { useTimeFormatters } from "client/utils/useTimeFormatters";

export const MainEventProgramVisibleTime = (): ReactNode => {
  const { getDateAndTime } = useTimeFormatters();
  const { mainEventProgramVisibleTime } = eventConfig.get();
  if (!mainEventProgramVisibleTime) {
    return null;
  }
  return getDateAndTime(mainEventProgramVisibleTime);
};
