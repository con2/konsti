import { eventConfig } from "shared/config/eventConfig";
import { EventConfig } from "shared/config/eventConfigTypes";
import { ProgramItem } from "shared/types/models/programItem";

// Puts the program item into a batch lotteried at the given time rather than at its own start,
// keeping the batches mocked before it, alongside any other event config the test needs
export const mockParentStartTime = ({
  programItem,
  parentStartTime,
  eventConfig: overrides = {},
}: {
  programItem: ProgramItem;
  parentStartTime: string;
  eventConfig?: Omit<Partial<EventConfig>, "startTimesByParentIds">;
}): void => {
  eventConfig.override({
    ...overrides,
    startTimesByParentIds: new Map([
      ...eventConfig.get().startTimesByParentIds,
      [programItem.parentId, parentStartTime],
    ]),
  });
};
