import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import prettier from "prettier";
import { AssignmentAlgorithm } from "shared/config/eventConfigTypes";

export type BenchmarkedAlgorithm =
  AssignmentAlgorithm.PADG | AssignmentAlgorithm.RANDOM;

export interface AlgorithmResult {
  // Statements executed, which depends on the code and not on the machine
  steps: number;
  // Only in a timed run
  timeMs?: number;
  attendees: number;
  happiness: number;
  // Changes when any lottery gives a different result or draws a different number of random numbers
  digest: string;
}

export type EventResult = Record<BenchmarkedAlgorithm, AlgorithmResult>;

// Times compare only between runs with the same one of these
interface TimedOn {
  cpu: string;
  node: string;
}

export interface BenchmarkResults {
  timedOn?: TimedOn;
  events: Partial<Record<string, EventResult>>;
}

// "npm" holds the numbers of the packages the algorithms were moved from. It was measured once
// and is never rewritten.
type ResultsName = "npm" | "latest";

const resultsFile = (name: ResultsName): string =>
  path.join(import.meta.dirname, "results", `${name}.json`);

export const getTimedOn = (): TimedOn => {
  return {
    cpu: os.cpus()[0]?.model.trim() ?? "unknown",
    node: process.version,
  };
};

export const readResults = (
  name: ResultsName,
): BenchmarkResults | undefined => {
  const file = resultsFile(name);
  if (!fs.existsSync(file)) {
    return undefined;
  }
  return JSON.parse(fs.readFileSync(file, "utf8")) as BenchmarkResults;
};

export const writeLatestResults = async (
  results: BenchmarkResults,
): Promise<string> => {
  const file = resultsFile("latest");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    await prettier.format(JSON.stringify(results), { parser: "json" }),
    "utf8",
  );
  return file;
};
