import { createHash } from "node:crypto";
import { Command } from "commander";
import { mapValues, mean, sumBy, unique } from "remeda";
import { eventConfig } from "shared/config/eventConfig";
import { AssignmentAlgorithm } from "shared/config/eventConfigTypes";
import {
  PastEvent,
  findPastEvent,
  getPastEventKey,
  pastEvents,
} from "shared/config/past-events";
import { User } from "shared/types/models/user";
import { serverConfig } from "server/config/serverConfig";
import { calculateHappiness } from "server/features/assignment/padg/utils/calculateHappiness";
import { sortList } from "server/features/assignment/padg/utils/runPadgAssignment";
import { getEvents } from "server/features/assignment/utils/getEvents";
import { getGroups } from "server/features/assignment/utils/getGroups";
import { getList } from "server/features/assignment/utils/getList";
import { getRandomAndPadgInput } from "server/features/assignment/utils/getRandomAndPadgInput";
import { getStartingProgramItems } from "server/features/assignment/utils/getStartingProgramItems";
import {
  getValidLotterySignupProgramItems,
  prepareAssignmentParams,
} from "server/features/assignment/utils/prepareAssignmentParams";
import {
  AlgorithmResult,
  BenchmarkResults,
  BenchmarkedAlgorithm,
  EventResult,
  getTimedOn,
  readResults,
  writeLatestResults,
} from "server/test/scripts/benchmark-assignment/benchmarkResults";
import {
  Algorithms,
  countSteps,
  loadCountedAlgorithms,
  plainAlgorithms,
} from "server/test/scripts/benchmark-assignment/countSteps";
import { overrideEventConfig } from "server/test/scripts/simulate-lottery/overrideEventConfig";
import {
  PastEventDump,
  readPastEventDump,
} from "server/test/scripts/simulate-lottery/pastEventDump";
import { seedMathRandom } from "server/test/utils/seededRandom";
import {
  Event,
  Group,
  ListItem,
  PadgRandomAssignResult,
} from "server/types/assignmentTypes";
import { logger } from "server/utils/logger";
import { runScript } from "server/utils/runScript";

// Fixed rather than options, because results are comparable only when these are the same
const seed = 1;
const timedRepetitions = 5;
// PADG takes half a minute on the largest lotteries, where one run is long enough to trust
const maxRepeatedMs = 1000;

const algorithms: readonly BenchmarkedAlgorithm[] = [
  AssignmentAlgorithm.PADG,
  AssignmentAlgorithm.RANDOM,
];

interface Options {
  event?: string;
  time?: boolean;
  save?: boolean;
  check?: boolean;
}

interface LotteryInput {
  groups: Group[];
  events: Event[];
  list: ListItem[];
  // One per PADG round, as the server orders them
  sortedLists: ListItem[][];
}

const write = (line: string): void => {
  process.stdout.write(`${line}\n`);
};

const toUser = (dumpUser: PastEventDump["users"][number]): User => {
  return {
    ...dumpUser,
    kompassiUsernameAccepted: false,
    createdAt: "",
    eventLogItems: [],
    email: "",
    emailNotificationPermitAsked: false,
  };
};

const buildInput = (
  dump: PastEventDump,
  users: User[],
  assignmentTime: string,
): LotteryInput | undefined => {
  seedMathRandom(seed);

  const { validLotterySignupsUsers } = prepareAssignmentParams(
    users,
    dump.programItems,
    [],
  );
  const { lotterySignupProgramItems, attendeeGroups } = getRandomAndPadgInput(
    validLotterySignupsUsers,
    getStartingProgramItems(
      getValidLotterySignupProgramItems(dump.programItems),
      assignmentTime,
    ),
  );
  if (lotterySignupProgramItems.length === 0) {
    return undefined;
  }

  const groups = getGroups(
    attendeeGroups,
    assignmentTime,
    lotterySignupProgramItems,
  );
  const events = getEvents(lotterySignupProgramItems, []);
  const list = getList({
    attendeeGroups,
    assignmentTime,
    lotteryParticipantDirectSignups: [],
    lotterySignupProgramItems,
    allProgramItems: dump.programItems,
  });
  const sortedLists = Array.from(
    { length: serverConfig.get().padgAssignmentRounds },
    (_, round) => sortList(list, round),
  );
  return { groups, events, list, sortedLists };
};

const readInputs = (pastEvent: PastEvent): LotteryInput[] => {
  const dumpResult = readPastEventDump(pastEvent);
  if (!dumpResult.ok) {
    return [];
  }
  const dump = dumpResult.value;
  const users = dump.users.map((dumpUser) => toUser(dumpUser));
  const assignmentTimes = unique(
    dump.recordedRuns.map((recordedRun) => recordedRun.assignmentTime),
  );
  return assignmentTimes.flatMap(
    (assignmentTime) => buildInput(dump, users, assignmentTime) ?? [],
  );
};

// Returns every candidate the algorithm offers: one per round for PADG, its best one for random.
// The algorithms may change their input, so each run gets a copy, made outside the measured call.
const prepareRun = (
  implementations: Algorithms,
  algorithm: BenchmarkedAlgorithm,
  input: LotteryInput,
): (() => unknown[]) => {
  const { groups, events, list, sortedLists } = input;

  if (algorithm === AssignmentAlgorithm.PADG) {
    const rounds = sortedLists.map((sortedList) =>
      structuredClone({ groups, events, list: sortedList }),
    );
    return () =>
      rounds.map((round) =>
        implementations.padg({
          ...round,
          updateL: (updateInput) => updateInput.list,
        }),
      );
  }

  const copy = structuredClone({ groups, events, L: list });
  return () => [
    implementations.random({
      ...copy,
      updateL: (updateInput) => updateInput.L,
      assignmentRounds: serverConfig.get().randomAssignmentRounds,
    }),
  ];
};

const isAssignment = (
  candidate: unknown,
): candidate is PadgRandomAssignResult[] => Array.isArray(candidate);

// The server uses the happiest candidate
const getPlacement = (
  candidates: readonly unknown[],
  groups: Group[],
): Pick<AlgorithmResult, "attendees" | "happiness"> => {
  const sizeByGroupId = new Map(groups.map((group) => [group.id, group.size]));
  let best = { attendees: 0, happiness: 0 };
  for (const candidate of candidates) {
    if (!isAssignment(candidate)) {
      continue;
    }
    const happiness = calculateHappiness(candidate, groups);
    if (happiness > best.happiness) {
      const attendees = sumBy(candidate, ({ id, assignment }) =>
        assignment === -1 ? 0 : (sizeByGroupId.get(id) ?? 0),
      );
      best = { attendees, happiness };
    }
  }
  return best;
};

const round = (value: number): number => Math.round(value * 100) / 100;

const measureResult = (
  countedAlgorithms: Algorithms,
  algorithm: BenchmarkedAlgorithm,
  inputs: readonly LotteryInput[],
): AlgorithmResult => {
  const hash = createHash("sha256");
  const measurements = inputs.map((input) => {
    const run = prepareRun(countedAlgorithms, algorithm, input);
    seedMathRandom(seed);
    const { result: candidates, steps } = countSteps(run);
    hash.update(JSON.stringify([candidates, Math.random()]));
    return { steps, ...getPlacement(candidates, input.groups) };
  });

  return {
    steps: sumBy(measurements, (measurement) => measurement.steps),
    attendees: sumBy(measurements, (measurement) => measurement.attendees),
    happiness: round(
      mean(measurements.map((measurement) => measurement.happiness)) ?? 0,
    ),
    digest: hash.digest("hex").slice(0, 16),
  };
};

const measureTimeMs = (
  algorithm: BenchmarkedAlgorithm,
  inputs: readonly LotteryInput[],
): number => {
  const fastest = inputs.map(() => Infinity);
  const spent = inputs.map(() => 0);

  // Repeated over the whole event rather than lottery by lottery, so a moment of load on the
  // machine does not hit every repetition of the same lottery
  for (let repetition = 0; repetition < timedRepetitions; repetition++) {
    for (const [index, input] of inputs.entries()) {
      if (spent[index] > maxRepeatedMs) {
        continue;
      }
      const run = prepareRun(plainAlgorithms, algorithm, input);
      seedMathRandom(seed);
      const startedAt = performance.now();
      run();
      const elapsedMs = performance.now() - startedAt;
      fastest[index] = Math.min(fastest[index], elapsedMs);
      spent[index] += elapsedMs;
    }
  }

  return round(sumBy(fastest, (timeMs) => timeMs));
};

// Undefined when the event has no lotteries to run
const measureEvent = <T>(
  pastEvent: PastEvent,
  measure: (
    algorithm: BenchmarkedAlgorithm,
    inputs: readonly LotteryInput[],
  ) => T,
): Record<BenchmarkedAlgorithm, T> | undefined => {
  const currentEventConfig = eventConfig.get;
  overrideEventConfig(pastEvent.eventConfig);
  try {
    const inputs = readInputs(pastEvent);
    if (inputs.length === 0) {
      return undefined;
    }
    return {
      [AssignmentAlgorithm.PADG]: measure(AssignmentAlgorithm.PADG, inputs),
      [AssignmentAlgorithm.RANDOM]: measure(AssignmentAlgorithm.RANDOM, inputs),
    };
  } finally {
    eventConfig.get = currentEventConfig;
  }
};

const formatChange = (current: number, saved: number): string => {
  const percent = (current / saved - 1) * 100;
  return `${percent >= 0 ? "+" : ""}${percent.toFixed(2)}%`;
};

const describeMeasurement = ({
  steps,
  timeMs,
}: Pick<AlgorithmResult, "steps" | "timeMs">): string => {
  const time = timeMs === undefined ? "" : `, ${timeMs} ms`;
  return `${steps.toLocaleString("en-US")} steps${time}`;
};

const describeMeasurementChange = (
  current: Pick<AlgorithmResult, "steps" | "timeMs">,
  saved: Pick<AlgorithmResult, "steps" | "timeMs">,
): string => {
  const steps =
    current.steps === saved.steps
      ? "same steps"
      : `${formatChange(current.steps, saved.steps)} steps`;
  const time =
    current.timeMs === undefined || saved.timeMs === undefined
      ? ""
      : `, ${formatChange(current.timeMs, saved.timeMs)} time`;
  return `${steps}${time}`;
};

const describeChange = (
  current: AlgorithmResult,
  saved: AlgorithmResult | undefined,
): string => {
  if (!saved) {
    return "-";
  }
  const results =
    current.digest === saved.digest
      ? "same results"
      : `RESULTS DIFFER (${saved.attendees} attendees, happiness ${saved.happiness}%)`;
  return `${describeMeasurementChange(current, saved)}, ${results}`;
};

const reportEvent = (
  event: string,
  result: EventResult,
  latest: BenchmarkResults | undefined,
  npm: BenchmarkResults | undefined,
): void => {
  write(`\n${event}`);
  for (const algorithm of algorithms) {
    const current = result[algorithm];
    write(
      `  ${algorithm}: ${describeMeasurement(current)}, ${current.attendees} attendees, happiness ${current.happiness}%`,
    );
    write(
      `    vs latest: ${describeChange(current, latest?.events[event]?.[algorithm])}`,
    );
    write(
      `    vs npm:    ${describeChange(current, npm?.events[event]?.[algorithm])}`,
    );
  }
};

const reportTotals = (
  results: BenchmarkResults,
  latest: BenchmarkResults | undefined,
  npm: BenchmarkResults | undefined,
): void => {
  write("\nTotal");
  const events = Object.keys(results.events);
  for (const algorithm of algorithms) {
    const total = (
      from: BenchmarkResults,
    ): Pick<AlgorithmResult, "steps" | "timeMs"> => {
      const sum = (key: "steps" | "timeMs"): number =>
        sumBy(events, (event) => from.events[event]?.[algorithm][key] ?? 0);
      return {
        steps: sum("steps"),
        timeMs: from.timedOn ? round(sum("timeMs")) : undefined,
      };
    };
    const current = total(results);
    const versus = (saved: BenchmarkResults | undefined): string =>
      saved ? describeMeasurementChange(current, total(saved)) : "-";
    write(`  ${algorithm}: ${describeMeasurement(current)}`);
    write(`    vs latest: ${versus(latest)}`);
    write(`    vs npm:    ${versus(npm)}`);
  }
};

// Times from another machine or Node version are left out, since they say nothing about the code
const readComparableResults = (
  name: "npm" | "latest",
  timedOn: BenchmarkResults["timedOn"],
): BenchmarkResults | undefined => {
  const saved = readResults(name);
  if (!saved || !timedOn) {
    return saved;
  }
  const savedOn = saved.timedOn;
  if (savedOn?.cpu === timedOn.cpu && savedOn.node === timedOn.node) {
    return saved;
  }
  write(
    savedOn
      ? `Times of ${name} are from ${savedOn.cpu}, Node ${savedOn.node}, and not comparable with this run`
      : `The ${name} numbers have no times to compare with`,
  );
  return {
    events: mapValues(
      saved.events,
      (event) =>
        event &&
        mapValues(event, (result) => {
          return { ...result, timeMs: undefined };
        }),
    ),
  };
};

const benchmarkAssignment = async (): Promise<number> => {
  const commander = new Command();
  commander
    .name("benchmark-assignment")
    .description(
      "Count the steps the assignment algorithms take on past events' lotteries and compare with the saved numbers",
    )
    .option(
      "-e, --event <key>",
      'Only this event, as "<datafile directory>/<year>"',
    )
    .option("-t, --time", "Also measure the time, on an otherwise idle machine")
    .option("-s, --save", "Save the numbers as the latest ones")
    .option(
      "-c, --check",
      "Exit non-zero when results differ from the latest ones, whatever the steps and times",
    )
    .addHelpText(
      "after",
      `\nKnown events:\n  ${pastEvents.map(getPastEventKey).join(", ")}`,
    );
  commander.parse(process.argv);
  const options = commander.opts<Options>();

  if (options.event !== undefined && options.save) {
    logger.error(new Error("--save needs every event, so leave out --event"));
    return 1;
  }
  const selectedEvent =
    options.event === undefined ? undefined : findPastEvent(options.event);
  if (options.event !== undefined && !selectedEvent) {
    logger.error(new Error(`Unknown event "${options.event}"`));
    return 1;
  }

  const timedOn = options.time ? getTimedOn() : undefined;
  const latest = readComparableResults("latest", timedOn);
  const npm = readComparableResults("npm", timedOn);
  const results: BenchmarkResults = { timedOn, events: {} };
  const selectedEvents = selectedEvent ? [selectedEvent] : pastEvents;

  // Timed before anything is counted, so the counted copies cannot affect how V8 has optimized
  // what the timed ones share with them
  const times = new Map(
    options.time
      ? selectedEvents.map((pastEvent) => [
          pastEvent,
          measureEvent(pastEvent, measureTimeMs),
        ])
      : [],
  );

  const countedAlgorithms = await loadCountedAlgorithms();
  for (const pastEvent of selectedEvents) {
    const event = getPastEventKey(pastEvent);
    const result = measureEvent(pastEvent, (algorithm, inputs) => {
      const { steps, ...placement } = measureResult(
        countedAlgorithms,
        algorithm,
        inputs,
      );
      const timeMs = times.get(pastEvent)?.[algorithm];
      return { steps, timeMs, ...placement };
    });
    if (!result) {
      write(`\n${event}\n  skipped, no lotteries to run`);
      continue;
    }
    results.events[event] = result;
    reportEvent(event, result, latest, npm);
  }
  reportTotals(results, latest, npm);
  if (selectedEvent && options.time) {
    write(
      "  NOTE: one event alone runs less warmed up than in the saved full runs, so compare times only in a full run",
    );
  }

  if (options.save) {
    write(`\nSaved to ${await writeLatestResults(results)}`);
  }

  const differs = Object.keys(results.events).some((event) =>
    algorithms.some(
      (algorithm) =>
        results.events[event]?.[algorithm].digest !==
        latest?.events[event]?.[algorithm].digest,
    ),
  );
  return options.check && differs ? 1 : 0;
};

await runScript("Failed to benchmark the assignment algorithms", async () => {
  process.exitCode = await benchmarkAssignment();
});
