import { id } from "server/types/assignmentTypes";

// For ids the algorithms' input checks have shown to exist
export const getById = <T extends { id: id }>(
  items: readonly T[],
  itemId: id,
): T => {
  const found = items.find((item) => item.id === itemId);
  if (!found) {
    // eslint-disable-next-line no-restricted-syntax -- Caught where the algorithm is run
    throw new Error(`Assignment data has no item with id ${itemId}`);
  }
  return found;
};
