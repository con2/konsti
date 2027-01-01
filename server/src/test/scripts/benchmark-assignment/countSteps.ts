// tsx, which runs this script, is built on the same API
// eslint-disable-next-line n/no-unsupported-features/node-builtins
import { registerHooks } from "node:module";
import { createInstrumenter } from "istanbul-lib-instrument";
import { sumBy } from "remeda";
import { eventAssignment as padgEventAssignment } from "server/features/assignment/algorithms/eventassigner-js/eventAssignment";
import { eventAssignment as randomEventAssignment } from "server/features/assignment/algorithms/eventassigner-random/eventAssignment";

export interface Algorithms {
  padg: typeof padgEventAssignment;
  random: typeof randomEventAssignment;
}

export const plainAlgorithms: Algorithms = {
  padg: padgEventAssignment,
  random: randomEventAssignment,
};

// Marks the URL of a module to load with counters, which also makes it a separate copy
const countedMark = "counted-steps";
const countersName = "__countedSteps__";

// Only these get counters. A module further away may hold state, such as the event config, that a
// second copy would not share.
const algorithmsDir = new URL(
  "../../../features/assignment/algorithms/",
  import.meta.url,
).href;

const isCounted = (url: string | undefined): boolean =>
  url?.includes(countedMark) ?? false;

const markCounted = (url: string): string =>
  `${url}${url.includes("?") ? "&" : "?"}${countedMark}`;

const registerCounting = (): void => {
  const instrumenter = createInstrumenter({
    esModules: true,
    coverageVariable: countersName,
  });

  registerHooks({
    resolve: (specifier, context, nextResolve) => {
      const resolved = nextResolve(specifier, context);
      const needsMark =
        isCounted(context.parentURL) &&
        resolved.url.startsWith(algorithmsDir) &&
        !isCounted(resolved.url);
      return needsMark
        ? { ...resolved, url: markCounted(resolved.url) }
        : resolved;
    },
    load: (url, context, nextLoad) => {
      const loaded = nextLoad(url, context);
      if (!isCounted(url) || !loaded.source) {
        return loaded;
      }
      const source =
        typeof loaded.source === "string"
          ? loaded.source
          : new TextDecoder().decode(loaded.source);
      return { ...loaded, source: instrumenter.instrumentSync(source, url) };
    },
  });
};

export const loadCountedAlgorithms = async (): Promise<Algorithms> => {
  registerCounting();
  const padg = (await import(
    markCounted(`${algorithmsDir}eventassigner-js/eventAssignment.ts`)
  )) as { eventAssignment: Algorithms["padg"] };
  const random = (await import(
    markCounted(`${algorithmsDir}eventassigner-random/eventAssignment.ts`)
  )) as { eventAssignment: Algorithms["random"] };
  return { padg: padg.eventAssignment, random: random.eventAssignment };
};

const readSteps = (): number => {
  const files =
    (globalThis as { [countersName]?: Record<string, { s: object }> })[
      countersName
    ] ?? {};
  return sumBy(Object.values(files), (file) =>
    sumBy(Object.values(file.s) as number[], (count) => count),
  );
};

// How many statements of the counted algorithms the function executes
export const countSteps = <T>(run: () => T): { result: T; steps: number } => {
  const before = readSteps();
  const result = run();
  return { result, steps: readSteps() - before };
};
