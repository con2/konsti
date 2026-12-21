import { ReactNode } from "react";
import { eventConfig } from "shared/config/eventConfig";
import { EventName } from "shared/config/eventConfigTypes";

interface Props {
  children: ReactNode;
}

export const Ropecon = ({ children }: Props): ReactNode => {
  return eventConfig.get().eventName === EventName.ROPECON ? children : null;
};
