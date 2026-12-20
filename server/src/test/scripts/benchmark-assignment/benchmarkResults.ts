import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import prettier from "prettier";
import { AssignmentAlgorithm } from "shared/config/eventConfigTypes";

export type BenchmarkedAlgorithm =
  AssignmentAlgorithm.PADG | AssignmentAlgorithm.RANDOM;

export interface AlgorithmResult {
  timeMs: number;
  attendees: number;
  happiness: number;
  // Changes when any lottery gives a different result or draws a different number of random numbers
  digest: string;
}

export type EventResult = Record<BenchmarkedAlgorithm, AlgorithmResult>;

export interface BenchmarkResults {
  // Times compare only between runs on the same machine and Node version
  cpu: string;
  node: string;
  events: Partial<Record<string, EventResult>>;
}

// "npm" holds the numbers of the packages the algorithms were moved from. It was measured once,
// before they were removed, and is never rewritten.
type ResultsName = "npm" | "latest";

const resultsFile = (name: ResultsName): string =>
  path.join(import.meta.dirname, "results", `${name}.json`);

export const getEnvironment = (): Pick<BenchmarkResults, "cpu" | "node"> => {
  return { cpu: os.cpus()[0].model.trim(), node: process.version };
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
