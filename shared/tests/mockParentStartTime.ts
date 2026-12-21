import { vi } from "vitest";
import { eventConfig } from "shared/config/eventConfig";
import { EventConfig } from "shared/config/eventConfigTypes";
import { ProgramItem } from "shared/types/models/programItem";

// Puts the program item into a batch lotteried at the given time rather than at its own start,
// keeping the batches mocked before it, alongside any other event config the test needs. A
// file without a mock reset carries earlier overrides forward.
export const mockParentStartTime = ({
  programItem,
  parentStartTime,
  eventConfig: overrides = {},
}: {
  programItem: ProgramItem;
  parentStartTime: string;
  eventConfig?: Omit<Partial<EventConfig>, "startTimesByParentIds">;
}): void => {
  vi.spyOn(eventConfig, "get").mockReturnValue({
    // The spy's own value when one is already installed, so mocks build on each other
    ...eventConfig.get(),
    ...overrides,
    startTimesByParentIds: new Map([
      ...eventConfig.get().startTimesByParentIds,
      [programItem.parentId, parentStartTime],
    ]),
  });
};
