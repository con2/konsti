import { expect, test } from "vitest";
import { configGetter } from "shared/config/configGetter";

test("should return the base config until overridden", () => {
  const config = configGetter({ a: 1, b: 2 });

  expect(config.get()).toEqual({ a: 1, b: 2 });
});

test("should compose successive overrides", () => {
  const config = configGetter({ a: 1, b: 2, c: 3 });

  config.override({ a: 10 });
  config.override({ b: 20 });

  expect(config.get()).toEqual({ a: 10, b: 20, c: 3 });
});

test("should return to the base config on reset", () => {
  const config = configGetter({ a: 1, b: 2 });
  config.override({ a: 10 });

  config.reset();

  expect(config.get()).toEqual({ a: 1, b: 2 });
});

test("should leave the base config object untouched", () => {
  const base = { a: 1 };
  const config = configGetter(base);

  config.override({ a: 10 });

  expect(base).toEqual({ a: 1 });
});
