import { expect, test } from "vitest";
import { kompassiProgramItemMapper } from "server/kompassi/kompassiProgramItemMapper";
import { mockKompassiProgramItem } from "server/kompassi/test/mockKompassiProgramItem";

test("should map a program item with neither a location nor a room", () => {
  const [programItem] = kompassiProgramItemMapper([
    {
      ...mockKompassiProgramItem,
      cachedDimensions: {
        ...mockKompassiProgramItem.cachedDimensions,
        room: [],
      },
      scheduleItems: mockKompassiProgramItem.scheduleItems.map(
        (scheduleItem) => ({ ...scheduleItem, location: "" }),
      ),
    },
  ]);

  expect(programItem?.location).toEqual("");
});
