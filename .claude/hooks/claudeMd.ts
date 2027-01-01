import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { getGitChanges } from "./gitChanges.ts";
import { getProjectRoot } from "./nodeTool.ts";
import { getSessionScope } from "./transcriptFiles.ts";

// Stop hook: when a session makes structural changes (a directory added, files
// renamed or deleted, or a package.json edited beyond minor and patch version
// bumps), remind Claude to review the relevant CLAUDE.md before finishing - for a
// deletion, the docs that name it, for a rename, those as well as its area's,
// and for a script whose command changed, the docs quoting it. Pure in-file
// edits are ignored on purpose - CLAUDE.md documents structure, scripts, and
// conventions, not line-level logic. A doc edited after every change it would
// be reminded of is skipped, since the session was already keeping it current.

interface StopHookInput {
  session_id?: string;
  transcript_path?: string;
  stop_hook_active?: boolean;
}

const chunks: Buffer[] = [];
for await (const chunk of process.stdin) chunks.push(chunk);
let input: StopHookInput = {};
try {
  input = JSON.parse(Buffer.concat(chunks).toString());
} catch {
  process.exit(0);
}

// Loop guard: never block a continuation we already triggered
if (input.stop_hook_active || process.env.KONSTI_SKIP_CLAUDEMD_HOOK) {
  process.exit(0);
}

const isPackageJson = (p: string): boolean => /(^|\/)package\.json$/.test(p);

// Map a changed path to the CLAUDE.md that documents it
const ownerOf = (p: string): string | null => {
  if (/(^|\/)CLAUDE\.md$/.test(p)) return null; // don't nag about the doc itself
  if (p.startsWith(".claude/") || p.startsWith(".history/")) return null;
  if (p.startsWith("client/")) return "client/CLAUDE.md";
  if (p.startsWith("server/")) return "server/CLAUDE.md";
  if (p.startsWith("shared/")) return "shared/CLAUDE.md";
  if (p.startsWith("playwright/")) return "playwright/CLAUDE.md";
  if (p.startsWith("browserstack/")) return "browserstack/CLAUDE.md";
  return "CLAUDE.md"; // root: top-level files and new directories
};

const dependencyFields = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
  "resolutions",
];

// Below 1.0 a minor bump can break as a major one does
const breakingPart = (version: string): string => {
  const [major = "", minor = ""] = version.split(".", 2);
  return major === "0" ? `0.${minor}` : major;
};

// Keeps the major version and the package an npm: alias points at, so only a
// minor or patch bump compares equal
const withoutMinorVersion = (spec: unknown): unknown => {
  if (typeof spec !== "string") {
    return spec;
  }
  // A plain version, or one after the last @ as in npm:typescript@7.0.2 and
  // packageManager's yarn@4.19.0+sha512.<hash>
  const version = /^(.*@)?(\d[^@+]*)(\+.*)?$/u.exec(spec);
  if (!version) {
    return spec;
  }
  return `${version.at(1) ?? ""}${breakingPart(version[2] ?? "")}`;
};

// Drops scripts, which are compared by name, and minor and patch versions of
// dependencies and the package manager, while a major bump, an added or removed
// dependency, or any other field still differs
const withoutVersions = (parsed: Record<string, unknown>): string => {
  const manifest: Record<string, unknown> = { ...parsed, scripts: undefined };
  for (const field of dependencyFields) {
    const deps = manifest[field];
    if (deps && typeof deps === "object") {
      manifest[field] = Object.entries(deps)
        .toSorted(([a], [b]) => a.localeCompare(b))
        .map(([name, spec]) => [name, withoutMinorVersion(spec)]);
    }
  }
  manifest.packageManager = withoutMinorVersion(manifest.packageManager);
  return JSON.stringify(manifest);
};

const root = getProjectRoot();

// Structural = a file appearing / disappearing / moving. A package.json edit is
// judged by its content instead, in packageJsonDocs.
const isStructural = (code: string): boolean => {
  return /[ADRC]/.test(code) || code === "??";
};

let claudeMdTexts: [string, string][] | undefined;
const getClaudeMdTexts = (): [string, string][] => {
  if (!claudeMdTexts) {
    let docs: string[] = [];
    try {
      docs = execFileSync(
        "git",
        [
          "ls-files",
          "-z",
          "--cached",
          "--others",
          "--exclude-standard",
          "--",
          ":(glob)**/CLAUDE.md",
          // Detail a CLAUDE.md hands off to a skill lives there instead
          ":(glob).claude/skills/**/SKILL.md",
        ],
        { encoding: "utf8", cwd: root },
      )
        .split("\0")
        .filter(Boolean);
    } catch {
      // Not a git checkout: no docs to match against
    }
    // The index still lists a doc deleted but not yet staged
    claudeMdTexts = docs
      .filter((doc) => existsSync(path.join(root, doc)))
      .map((doc) => [doc, readFileSync(path.join(root, doc), "utf8")]);
  }
  return claudeMdTexts;
};

let repoFiles: string[] | undefined;
const getRepoFiles = (): string[] => {
  if (!repoFiles) {
    try {
      repoFiles = execFileSync(
        "git",
        ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
        { encoding: "utf8", cwd: root },
      )
        .split("\0")
        .filter((file) => file && existsSync(path.join(root, file)));
    } catch {
      repoFiles = [];
    }
  }
  return repoFiles;
};

// The fewest parent directories that tell the file apart from others of the
// same name, as index.ts or package.json have, since the bare name then says
// nothing about which one a doc means. Undefined when no path suffix does.
const distinguishingDirectories = (p: string): string | undefined => {
  const segments = p.split("/");
  const others = getRepoFiles().filter((file) => file !== p);
  for (let count = 1; count <= segments.length; count++) {
    const suffix = segments.slice(-count).join("/");
    if (
      others.every((file) => !(file === suffix || file.endsWith(`/${suffix}`)))
    ) {
      return segments
        .slice(-count, -1)
        .map((dir) => `${dir}/`)
        .join("");
    }
  }
  return undefined;
};

const escapeRegExp = (text: string): string => {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
};

// Asks git rather than the disk: a folder left behind by rm, or holding only
// ignored build output, is gone from the repo all the same. The index still
// lists a file deleted but not yet staged, hence the existence check.
const holdsNoFiles = (dir: string): boolean => {
  try {
    return execFileSync(
      "git",
      [
        "ls-files",
        "-z",
        "--cached",
        "--others",
        "--exclude-standard",
        "--",
        // A name like [id] would otherwise be read as a wildcard
        `:(literal)${dir}`,
      ],
      { encoding: "utf8", cwd: root },
    )
      .split("\0")
      .filter(Boolean)
      .every((file) => !existsSync(path.join(root, file)));
  } catch {
    return false;
  }
};

// A file joining a directory that is already committed fits the structure the
// docs describe, so only one that starts a directory counts as an addition
const startsDirectory = (p: string): boolean => {
  // Git reports a wholly untracked directory as one entry ending in a slash
  if (p.endsWith("/")) {
    return true;
  }
  const dir = path.posix.dirname(p);
  if (dir === ".") {
    return false;
  }
  try {
    execFileSync("git", ["cat-file", "-e", `HEAD:${dir}`], {
      cwd: root,
      stdio: "ignore",
    });
    return false;
  } catch {
    return true;
  }
};

const gitChanges = getGitChanges(root);

const gitOutput = (args: string[]): string | undefined => {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return undefined;
  }
};

// Git reports a move that isn't staged as a deletion and an untracked file
// rather than as a rename, so the two are matched by name or content
const isUnstagedMove = (p: string): boolean => {
  const deletedPaths = gitChanges.filter((c) => c.deleted).map((c) => c.path);
  if (deletedPaths.length === 0) {
    return false;
  }
  const fileName = path.posix.basename(p);
  if (deletedPaths.some((d) => path.posix.basename(d) === fileName)) {
    return true;
  }
  const blob = gitOutput(["hash-object", "--", p]);
  return (
    blob !== undefined &&
    deletedPaths.some((d) => gitOutput(["rev-parse", `HEAD:${d}`]) === blob)
  );
};

// The directories a deletion emptied, which docs name rather than their files
const removedDirectories = (p: string): string[] => {
  const removed: string[] = [];
  for (
    let dir = path.posix.dirname(p);
    dir !== "." && holdsNoFiles(dir);
    dir = path.posix.dirname(dir)
  ) {
    removed.push(path.posix.basename(dir));
  }
  return removed;
};

// Bounded on both sides, so config.ts does not match vitest.config.ts and a
// stem does not match its test file, while a full stop ending a sentence is fine
const anyNameRegExp = (names: string[]): RegExp | undefined => {
  if (names.length === 0) {
    return undefined;
  }
  return new RegExp(
    String.raw`(^|[^\w.-])(${names.map(escapeRegExp).join("|")})($|[^\w.-]|\.(?!\w))`,
    "m",
  );
};

// A deletion is reported only to the docs naming it, and a removed directory is
// looked for only in its area's doc, since names like "utils" appear everywhere
const docsMentioning = (p: string, owner: string): string[] => {
  const fileName = path.posix.basename(p);
  const stem = fileName.replace(/\.[^.]+$/, "");
  // A one-case stem like "clock" or "README" reads as prose, so only camelCase
  const names = [fileName, ...(/[a-z][A-Z]/.test(stem) ? [stem] : [])];
  const directories = distinguishingDirectories(p);
  const fileWord = anyNameRegExp(
    names.map((name) => `${directories ?? ""}${name}`),
  );
  const directoryWord = anyNameRegExp(removedDirectories(p));
  return getClaudeMdTexts()
    .filter(
      ([doc, text]) =>
        // A name nothing tells apart, such as the root package.json, is
        // looked for only in its area's doc
        ((directories !== undefined || doc === owner) &&
          fileWord?.test(text)) ||
        (doc === owner && directoryWord?.test(text)),
    )
    .map(([doc]) => doc);
};

const scriptsOf = (
  manifest: Record<string, unknown>,
): Record<string, unknown> => {
  const { scripts } = manifest;
  return scripts && typeof scripts === "object"
    ? (scripts as Record<string, unknown>)
    : {};
};

// Docs mention a script inside a code span, as `start:dev` or `yarn workspace
// server start:dev`, and a bare name like "start" in prose means nothing
const docsQuotingScripts = (names: string[]): string[] => {
  const quoted = new RegExp(
    String.raw`\x60[^\x60\n]*?(?<![\w:-])(${names.map(escapeRegExp).join("|")})(?![\w:-])[^\x60\n]*\x60`,
  );
  return getClaudeMdTexts()
    .filter(([, text]) => quoted.test(text))
    .map(([doc]) => doc);
};

// An edited package.json concerns its area's doc when a dependency or another
// field changed or a script was added or removed. A script whose command alone
// changed concerns only the docs quoting it, and a version bump none.
const packageJsonDocs = (p: string, owner: string): string[] => {
  let committed: Record<string, unknown>;
  let current: Record<string, unknown>;
  try {
    committed = JSON.parse(
      execFileSync("git", ["show", `HEAD:${p}`], {
        encoding: "utf8",
        cwd: root,
      }),
    ) as Record<string, unknown>;
    current = JSON.parse(readFileSync(path.join(root, p), "utf8")) as Record<
      string,
      unknown
    >;
  } catch {
    return [owner];
  }
  const committedScripts = scriptsOf(committed);
  const currentScripts = scriptsOf(current);
  const names = [
    ...new Set([
      ...Object.keys(committedScripts),
      ...Object.keys(currentScripts),
    ]),
  ];
  if (
    withoutVersions(committed) !== withoutVersions(current) ||
    names.some((name) => !(name in committedScripts && name in currentScripts))
  ) {
    return [owner];
  }
  const changed = names.filter(
    (name) => committedScripts[name] !== currentScripts[name],
  );
  return changed.length === 0 ? [] : docsQuotingScripts(changed);
};

// A path that is gone takes the time of the nearest directory still there,
// since removing an entry updates it
const modifiedAt = (relPath: string): number => {
  const stat = statSync(path.join(root, relPath), { throwIfNoEntry: false });
  if (stat) {
    return stat.mtimeMs;
  }
  const parent = path.posix.dirname(relPath);
  return parent === relPath ? 0 : modifiedAt(parent);
};

interface Change {
  area: string;
  path: string;
  // The paths the change touched, both sides of a rename included
  files: string[];
  kind: string;
}

const scope = getSessionScope(input.transcript_path, root);

const changes: Change[] = [];
for (const { code, path: filePath, oldPath } of gitChanges) {
  // A moved file keeps its modification time, so the path it left is checked too
  const inSession =
    scope.touched(filePath) ||
    (oldPath !== undefined && scope.touched(oldPath));
  if (!inSession) continue;
  const owner = ownerOf(filePath);
  if (!owner) continue;
  if (isPackageJson(filePath) && code.includes("M")) {
    for (const area of packageJsonDocs(filePath, owner)) {
      changes.push({
        area,
        path: filePath,
        files: [filePath],
        kind: "scripts/deps changed",
      });
    }
    continue;
  }
  if (!isStructural(code)) continue;
  const kind =
    code === "??"
      ? "added"
      : code.includes("D")
        ? "deleted"
        : code.includes("R")
          ? "renamed"
          : "added";
  if (
    kind === "added" &&
    !startsDirectory(filePath) &&
    !isUnstagedMove(filePath)
  ) {
    continue;
  }
  const oldOwner = oldPath ? ownerOf(oldPath) : null;
  // A doc naming a renamed file names it by the path it had
  const areas =
    kind === "deleted"
      ? docsMentioning(filePath, owner)
      : kind === "renamed" && oldPath && oldOwner
        ? [owner, ...docsMentioning(oldPath, oldOwner)]
        : [owner];
  const shownPath =
    kind === "renamed" && oldPath ? `${oldPath} -> ${filePath}` : filePath;
  const files = oldPath ? [filePath, oldPath] : [filePath];
  for (const area of new Set(areas)) {
    changes.push({ area, path: shownPath, files, kind });
  }
}

const updatedAfterChanges = (area: string): boolean => {
  const docTime = modifiedAt(area);
  return changes
    .filter((c) => c.area === area)
    .flatMap((c) => c.files)
    .every((file) => modifiedAt(file) <= docTime);
};

const staleAreas = [...new Set(changes.map((c) => c.area))].filter(
  (area) => !updatedAfterChanges(area),
);
if (staleAreas.length === 0) process.exit(0);

// Per-session de-dupe: remind at most once per doc per session
const stateDir = path.join(tmpdir(), "konsti-claudemd-hook");
const stateFile = path.join(
  stateDir,
  `${input.session_id ?? "nosession"}.json`,
);
let nudged = new Set<string>();
try {
  nudged = new Set(JSON.parse(readFileSync(stateFile, "utf8")) as string[]);
} catch {
  // No prior state this session
}
const freshAreas = staleAreas.filter((a) => !nudged.has(a));
if (freshAreas.length === 0) process.exit(0);

try {
  mkdirSync(stateDir, { recursive: true });
  writeFileSync(stateFile, JSON.stringify([...nudged, ...freshAreas]));
} catch {
  // If state can't persist, the stop_hook_active guard still prevents loops
}

const lines = freshAreas.map((area) => {
  const items = changes
    .filter((c) => c.area === area)
    .map((c) => `${c.kind}: ${c.path}`)
    .slice(0, 8);
  return `- ${area} - ${items.join("; ")}`;
});

const reason =
  "Documentation check before finishing. This session made structural changes that " +
  "these docs may need to reflect:\n" +
  lines.join("\n") +
  "\n\nReview the listed doc(s). If any documented directory structure, " +
  "available scripts/commands, key files, or conventions are now inaccurate or incomplete, " +
  "update them concisely. If the docs are already accurate, make no changes and finish. " +
  "Do not document transient implementation detail or rewrite for style.";

process.stdout.write(JSON.stringify({ decision: "block", reason }));
process.exit(0);
