import { eventConfig } from "shared/config/eventConfig";
import { EventConfig } from "shared/config/eventConfigTypes";

export const config = {
  event: (): EventConfig => eventConfig,
};
