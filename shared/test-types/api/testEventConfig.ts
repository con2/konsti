import { z } from "zod";
import { EventConfigSchema } from "shared/config/eventConfigTypes";

// JSON has no Map, so the batches travel as entries
const StartTimesByParentIdsCodec = z.codec(
  z.array(z.tuple([z.string(), z.iso.datetime()])),
  z.map(z.string(), z.iso.datetime()),
  {
    decode: (entries) => new Map(entries),
    encode: (startTimes) => [...startTimes],
  },
);

// Strict, so a misspelled key fails the test that sent it instead of being ignored. The event
// name and year are left out because the browser storage keys are built from them at load.
export const TestEventConfigSchema = z
  .strictObject({
    ...EventConfigSchema.omit({
      eventName: true,
      eventYear: true,
      startTimesByParentIds: true,
    }).shape,
    startTimesByParentIds: StartTimesByParentIdsCodec,
  })
  .partial();

export type TestEventConfig = z.output<typeof TestEventConfigSchema>;

export type TestEventConfigJson = z.input<typeof TestEventConfigSchema>;
