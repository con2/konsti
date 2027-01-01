import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// Rewrites every tagged image reference in the Dockerfile (ARG and FROM lines)
// and in the workflows and local actions (uses: docker:// lines) to tag@digest,
// resolving the tag's current digest from the registry. The digest is the
// multi-arch index digest, so the platform is still picked at pull time. The
// "# Built <date> on <distro>" line above each reference is written here as
// well, so a digest can be read as a date and a base distro.

const yamlFilesIn = (dir: string): string[] => {
  return fs
    .readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".yml"))
    .map((name) => path.join(dir, name));
};

const files = [
  "Dockerfile",
  ...yamlFilesIn(path.join(".github", "workflows")),
  ...yamlFilesIn(path.join(".github", "actions")),
];

// Group 1: the line prefix, group 2: the tagged reference, group 3: an existing
// digest. The name needs a letter and the reference must end at a digest,
// whitespace or the line end, so an ARG value like 5000:5000 is not taken for
// an image. Registry ports and FROM --platform are not supported.
const imageReference =
  /^(ARG \w+=|FROM |\s+(?:- )?uses: docker:\/\/)((?=[\w./-]*[a-z])[\w./-]+:[\w.-]+)(@sha256:[0-9a-f]{64})?(?=\s|$)/u;

const contextLine = /^\s*# Built \d{4}-\d{2}-\d{2}( on .+)?$/u;

const docker = (args: string[], stderr: "inherit" | "pipe"): string => {
  return execFileSync("docker", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", stderr],
  }).trim();
};

const resolveDigest = (reference: string): string => {
  return docker(
    [
      "buildx",
      "imagetools",
      "inspect",
      reference,
      "--format",
      "{{.Manifest.Digest}}",
    ],
    "inherit",
  );
};

// The image config is keyed by platform for a multi-arch image and is a single
// object otherwise; the platforms are built together, so any created date will do
const resolveCreated = (pinned: string): string | undefined => {
  const parsed: unknown = JSON.parse(
    docker(
      [
        "buildx",
        "imagetools",
        "inspect",
        pinned,
        "--format",
        "{{json .Image}}",
      ],
      "inherit",
    ),
  );
  if (parsed === null || typeof parsed !== "object") {
    return undefined;
  }
  const configs = parsed as Record<string, unknown>;
  const config =
    "created" in configs
      ? configs
      : (configs["linux/amd64"] ?? Object.values(configs)[0]);
  const created =
    config !== null && typeof config === "object" && "created" in config
      ? config.created
      : undefined;
  return typeof created === "string" ? created.slice(0, 10) : undefined;
};

const reportDockerFailure = (pinned: string, error: unknown): void => {
  const stderr =
    error instanceof Error && "stderr" in error
      ? String(error.stderr).trim()
      : "";
  console.error(
    `Could not read the distro of ${pinned}: ${stderr || String(error)}`,
  );
  process.exitCode = 1;
};

// Distros whose VERSION_ID never changes, so it says nothing about the image
const rollingDistros = new Set(["wolfi"]);

// With the release, since that is what moves under an unchanged tag
const describeDistro = (osRelease: string): string | undefined => {
  const fields = new Map<string, string>();
  for (const line of osRelease.split("\n")) {
    // KEY=value, with the value optionally in double or single quotes
    const field = /^(\w+)=(["']?)(.*)\2$/u.exec(line.trim());
    const key = field?.[1];
    const value = field?.[3];
    if (key !== undefined && value !== undefined) {
      fields.set(key, value);
    }
  }
  const id = fields.get("ID");
  const name = id === "alpine" ? "Alpine" : fields.get("NAME");
  const version = fields.get("VERSION_ID");
  if (!name || !version || (id !== undefined && rollingDistros.has(id))) {
    return name;
  }
  return `${name} ${version}`;
};

const osReleasePaths = ["/etc/os-release", "/usr/lib/os-release"];

// Undefined when the image has no os-release, null when Docker failed and
// nothing is known
const resolveDistro = (pinned: string): string | undefined | null => {
  // Pulled on its own because docker run exits 1 when the daemon is
  // unreachable, just as cat does for a missing file
  try {
    docker(["pull", "--quiet", pinned], "pipe");
  } catch (error) {
    reportDockerFailure(pinned, error);
    return null;
  }
  for (const osReleasePath of osReleasePaths) {
    try {
      return describeDistro(
        docker(
          ["run", "--rm", "--entrypoint", "cat", pinned, osReleasePath],
          "pipe",
        ),
      );
    } catch (error) {
      const status =
        error instanceof Error && "status" in error ? error.status : undefined;
      // cat exits 1 for a missing file and docker run exits 127 without a cat
      if (status === 127) {
        return undefined;
      }
      if (status !== 1) {
        reportDockerFailure(pinned, error);
        return null;
      }
    }
  }
  return undefined;
};

interface Pin {
  digest: string;
  // Undefined when the build date or distro could not be read
  context: string | undefined;
}

const pins = new Map<string, Pin>();

const describe = (reference: string): Pin => {
  let pin = pins.get(reference);
  if (!pin) {
    const digest = resolveDigest(reference);
    const pinned = `${reference}@${digest}`;
    const created = resolveCreated(pinned);
    if (created === undefined) {
      console.error(`No created date in the image config for ${pinned}`);
      process.exitCode = 1;
    }
    const distro = resolveDistro(pinned);
    const context =
      created === undefined || distro === null
        ? undefined
        : `# Built ${created}${distro ? ` on ${distro}` : ""}`;
    pin = { digest, context };
    pins.set(reference, pin);
  }
  return pin;
};

for (const file of files) {
  const original = fs.readFileSync(file, "utf8");
  const output: string[] = [];

  for (const line of original.split("\n")) {
    const match = imageReference.exec(line);
    const [matched, prefix, reference] = match ?? [];
    if (!match || matched === undefined || reference === undefined) {
      output.push(line);
      continue;
    }
    const currentDigest = match[3];
    const { digest, context } = describe(reference);
    const indent = /^\s*/u.exec(line)?.[0] ?? "";

    const unchanged = currentDigest === `@${digest}`;
    // The context line describes the pinned digest, so one that cannot be
    // regenerated is dropped rather than left above a digest it does not describe
    const previous = output.at(-1);
    const hasContextLine = previous !== undefined && contextLine.test(previous);
    if (hasContextLine && (context !== undefined || !unchanged)) {
      output.pop();
    }
    if (context !== undefined) {
      output.push(`${indent}${context}`);
    }

    const summary =
      context?.slice("# ".length) ??
      (hasContextLine
        ? unchanged
          ? "context line kept"
          : "context line removed"
        : "no context line");
    if (unchanged) {
      console.log(`unchanged ${reference} (${summary})`);
      output.push(line);
      continue;
    }
    console.log(
      `updated ${reference}: ${currentDigest?.slice(1) ?? "no digest"} -> ${digest} (${summary})`,
    );
    output.push(`${prefix}${reference}@${digest}${line.slice(matched.length)}`);
  }

  const updated = output.join("\n");
  if (updated !== original) {
    fs.writeFileSync(file, updated);
  }
}
