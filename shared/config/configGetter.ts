// A method rather than a plain value, so tests can mock a config with vi.spyOn
export const configGetter = <T>(value: T): { get: () => T } => {
  return { get: () => value };
};
