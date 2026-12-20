import { createHash } from "node:crypto";
import { Command } from "commander";
import { mean, sumBy, unique } from "remeda";
import { config } from "shared/config";
import { AssignmentAlgorithm } from "shared/config/eventConfigTypes";
import {
  PastEvent,
  findPastEvent,
  getPastEventKey,
  pastEvents,
} from "shared/config/past-events";
import { User } from "shared/types/models/user";
import { eventAssignment as padgEventAssignment } from "server/features/assignment/eventassigner-js/eventAssignment";
import { eventAssignment as randomEventAssignment } from "server/features/assignment/eventassigner-random/eventAssignment";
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
  getEnvironment,
  readResults,
  writeLatestResults,
} from "server/test/scripts/benchmark-assignment/benchmarkResults";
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
const repetitions = 5;
// PADG takes half a minute on the largest lotteries, where one run is long enough to trust
const maxRepeatedMs = 1000;

const algorithms: readonly BenchmarkedAlgorithm[] = [
  AssignmentAlgorithm.PADG,
  AssignmentAlgorithm.RANDOM,
];

interface Options {
  event?: string;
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
    { length: config.server().padgAssignmentRounds },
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
// The algorithms may change their input, so each run gets a copy, made outside the timed call.
const prepareRun = (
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
        padgEventAssignment({
          ...round,
          updateL: (updateInput) => updateInput.list,
        }),
      );
  }

  const copy = structuredClone({ groups, events, L: list });
  return () => [
    randomEventAssignment({
      ...copy,
      updateL: (updateInput) => updateInput.L,
      assignmentRounds: config.server().randomAssignmentRounds,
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

const benchmarkAlgorithm = (
  algorithm: BenchmarkedAlgorithm,
  inputs: readonly LotteryInput[],
): AlgorithmResult => {
  const hash = createHash("sha256");
  const placements: ReturnType<typeof getPlacement>[] = [];
  const fastest = inputs.map(() => Infinity);
  const spent = inputs.map(() => 0);

  // Repeated over the whole event rather than lottery by lottery, so a moment of load on the
  // machine does not hit every repetition of the same lottery
  for (let repetition = 0; repetition < repetitions; repetition++) {
    for (const [index, input] of inputs.entries()) {
      if (spent[index] > maxRepeatedMs) {
        continue;
      }
      const run = prepareRun(algorithm, input);
      seedMathRandom(seed);
      const startedAt = performance.now();
      const candidates = run();
      const elapsedMs = performance.now() - startedAt;
      fastest[index] = Math.min(fastest[index], elapsedMs);
      spent[index] += elapsedMs;

      if (repetition === 0) {
        hash.update(JSON.stringify([candidates, Math.random()]));
        placements.push(getPlacement(candidates, input.groups));
      }
    }
  }

  return {
    timeMs: round(sumBy(fastest, (timeMs) => timeMs)),
    attendees: sumBy(placements, (placement) => placement.attendees),
    happiness: round(
      mean(placements.map((placement) => placement.happiness)) ?? 0,
    ),
    digest: hash.digest("hex").slice(0, 16),
  };
};

const benchmarkEvent = (pastEvent: PastEvent): EventResult | undefined => {
  const currentEventConfig = config.event;
  overrideEventConfig(pastEvent.eventConfig);
  try {
    const inputs = readInputs(pastEvent);
    if (inputs.length === 0) {
      return undefined;
    }
    return {
      [AssignmentAlgorithm.PADG]: benchmarkAlgorithm(
        AssignmentAlgorithm.PADG,
        inputs,
      ),
      [AssignmentAlgorithm.RANDOM]: benchmarkAlgorithm(
        AssignmentAlgorithm.RANDOM,
        inputs,
      ),
    };
  } finally {
    config.event = currentEventConfig;
  }
};

const formatTimeChange = (timeMs: number, savedMs: number): string => {
  const percent = (timeMs / savedMs - 1) * 100;
  return `${percent >= 0 ? "+" : ""}${percent.toFixed(1)}%`;
};

const describeChange = (
  current: AlgorithmResult,
  saved: AlgorithmResult | undefined,
): string => {
  if (!saved) {
    return "-";
  }
  const time = formatTimeChange(current.timeMs, saved.timeMs);
  if (current.digest === saved.digest) {
    return `${time}, same results`;
  }
  return `${time}, RESULTS DIFFER (${saved.attendees} attendees, happiness ${saved.happiness}%)`;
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
      `  ${algorithm}: ${current.timeMs} ms, ${current.attendees} attendees, happiness ${current.happiness}%`,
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
  write("\nTotal time");
  const events = Object.keys(results.events);
  for (const algorithm of algorithms) {
    const total = (from: BenchmarkResults): number =>
      sumBy(events, (event) => from.events[event]?.[algorithm].timeMs ?? 0);
    const timeMs = total(results);
    const versus = (saved: BenchmarkResults | undefined): string =>
      saved ? formatTimeChange(timeMs, total(saved)) : "-";
    write(
      `  ${algorithm}: ${round(timeMs)} ms, vs latest ${versus(latest)}, vs npm ${versus(npm)}`,
    );
  }

  for (const [name, saved] of Object.entries({ latest, npm })) {
    if (saved && (saved.cpu !== results.cpu || saved.node !== results.node)) {
      write(
        `  WARNING: ${name} was measured on ${saved.cpu}, Node ${saved.node}, so its times do not compare with this run`,
      );
    }
  }
};

const benchmarkAssignment = async (): Promise<number> => {
  const commander = new Command();
  commander
    .name("benchmark-assignment")
    .description(
      "Time the assignment algorithms on past events' lotteries and compare with the saved numbers",
    )
    .option(
      "-e, --event <key>",
      'Only this event, as "<datafile directory>/<year>"',
    )
    .option("-s, --save", "Save the numbers as the latest ones")
    .option(
      "-c, --check",
      "Exit non-zero when results differ from the latest ones, whatever the times",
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

  const latest = readResults("latest");
  const npm = readResults("npm");
  const results: BenchmarkResults = { ...getEnvironment(), events: {} };

  for (const pastEvent of selectedEvent ? [selectedEvent] : pastEvents) {
    const event = getPastEventKey(pastEvent);
    const result = benchmarkEvent(pastEvent);
    if (!result) {
      write(`\n${event}\n  skipped, no lotteries to run`);
      continue;
    }
    results.events[event] = result;
    reportEvent(event, result, latest, npm);
  }
  reportTotals(results, latest, npm);
  if (selectedEvent) {
    write(
      "  NOTE: one event alone runs less warmed up than in the saved full runs, so only a full run compares times fairly",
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
