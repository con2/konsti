import { z } from "zod";

export const settingsProfiles = [
  "production",
  "staging",
  "development",
  "ci",
] as const;

export const settingsProfileError = `Expected one of ${settingsProfiles.map((profile) => `"${profile}"`).join(", ")}`;

// Docker turns an unset build-arg into an empty string and the env file
// templates leave unfilled values empty, so both count as unset
const dropEmptyValues = (
  env: Record<string, string | undefined>,
): Record<string, string> => {
  return Object.fromEntries(
    Object.entries(env).filter(
      (entry): entry is [string, string] =>
        entry[1] !== undefined && entry[1] !== "",
    ),
  );
};

// The error names each invalid variable but never its value, since some are secrets
export const parseEnv = <T extends z.ZodType>(
  schema: T,
  env: Record<string, string | undefined>,
  label: string,
): z.output<T> => {
  const result = schema.safeParse(dropEmptyValues(env));
  if (!result.success) {
    // eslint-disable-next-line no-restricted-syntax -- fail fast on startup misconfiguration
    throw new Error(
      `Invalid ${label} environment variables:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
};
