import { ReactNode } from "react";
import { eventConfig } from "shared/config/eventConfig";
import { EventName } from "shared/config/eventConfigTypes";

interface Props {
  children: ReactNode;
}

export const Tracon = ({ children }: Props): ReactNode => {
  return eventConfig.get().eventName === EventName.TRACON ? children : null;
};
