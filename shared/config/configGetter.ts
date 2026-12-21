export interface ConfigGetter<T extends object> {
  get: () => T;
  override: (partial: Partial<T>) => void;
  reset: () => void;
}

// The override is a test seam: vitest sets it directly and the E2E dev endpoint sets it on
// a running server, so both kinds of test change a config the same way
export const configGetter = <T extends object>(base: T): ConfigGetter<T> => {
  // Merged once per override rather than per read, because the lottery reads the config
  // in hot loops
  let current = base;
  return {
    get: () => current,
    override: (partial) => {
      current = { ...current, ...partial };
    },
    reset: () => {
      current = base;
    },
  };
};
