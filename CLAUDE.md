# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Konsti is an event sign-up tool for conventions (Ropecon, Tracon, etc.). Users browse program items and sign up via lottery or direct sign-up (first-come-first-served). Supports group sign-ups, Kompassi OIDC integration, and admin assignment management.

See [docs/terminology.md](docs/terminology.md) for the glossary of domain terms.

## Design Rules

Some behaviour is settled deliberately and written down as a **design rule** rather than left to
the code to imply. The lottery's are in
[docs/en/lottery-design-rules.md](docs/en/lottery-design-rules.md); read them before changing
anything in that area.

- **Follow them.** When a design rule and a tidier implementation disagree, the implementation is
  usually the thing to change. A change that quietly makes a rule harder to hold is a bug even if
  every test passes.
- **Say so, clearly and up front, when a change would affect one.** Name the rule, say which way
  it moves, and let the developer decide before the work is done - not in a footnote afterwards.
  Changing a design rule must never come as a surprise.
- **Keep the document current.** A rule that changes is edited there in the same change that
  alters the behaviour, so the document never describes a rule the code stopped following. Adding a
  new rule, or retiring one, is the developer's call to make - propose it, don't assume it.

## Monorepo Structure

- **client/** — React 19 frontend (Vite, Redux Toolkit, styled-components, i18next for fi/en). See [client/CLAUDE.md](client/CLAUDE.md).
- **server/** — Express 5 backend (MongoDB/Mongoose, JWT auth, lottery assignment algorithms). See [server/CLAUDE.md](server/CLAUDE.md).
- **shared/** — Types, constants, configs, and utilities imported by client and server (not a Yarn workspace, used as a TypeScript path). See [shared/CLAUDE.md](shared/CLAUDE.md).
- **playwright/** — E2E tests. See [playwright/CLAUDE.md](playwright/CLAUDE.md).
- **scripts/** — root Node scripts for the combined coverage pipeline (see Combined Code Coverage below), for pinning Docker base images (see GitHub Actions below) and for pinning the supported browser versions (`yarn update-browsers`, see below). Run with plain `node`, so they must avoid TypeScript syntax that needs transformation (enums, path aliases).
- **eslint-rules/** — the project's own ESLint rules, registered as the `konsti` plugin in the root `eslint.config.ts` (see Code Style below). Changing one invalidates the CI lint cache, whose key hashes this directory, and the local one, since the plugin's version is a hash of the same files.
- **browserstack/** — real-device checks on BrowserStack, run in CI on pull requests touching the resume code and by hand, for what Playwright cannot reach: the client's page-resume handling on real iOS Safari (screen off, backgrounding, bfcache). A vitest run of its own driving real iPhones over WebDriver, plus plain-Node helper scripts, with its own lint block. See [browserstack/CLAUDE.md](browserstack/CLAUDE.md).

**Workspace-specific guidance lives in each directory's own `CLAUDE.md`** (loaded automatically when you work in that directory). Keep workspace-level detail there and this file to cross-cutting concerns.

Yarn 4 workspaces — only `client` and `server` are Yarn workspaces; `shared` and `playwright` are plain TypeScript directories consumed via the `shared/*` path alias and run via root scripts. Node >= 26.15.1. Use yarn, not npm. All code and scripts must be OS agnostic (Linux, Mac, Windows). Use exact dependency versions (e.g., `"vite": "7.3.1"`, not `"~7.3.1"` or `"^7.3.1"`). Yarn refuses package versions published less than seven days ago (`npmMinimalAgeGate` in `.yarnrc.yml`) and reports them as quarantined — pick the newest version past the gate rather than lowering it. Dependency rules that must hold across workspaces go in **`yarn.config.cjs`** ([Yarn constraints](https://yarnpkg.com/features/constraints), checked on install via `enableConstraintsChecks`). **Keep that exact filename:** Yarn 4 loads `yarn.config.cjs` and nothing else, and this fails open — renaming it to `.ts` makes Yarn evaluate nothing and still exit 0, enforcing no constraints while looking healthy. A passing `yarn constraints` is therefore not by itself evidence the rules ran; after changing them, break one deliberately and check that it fails. Typing comes from **`// @ts-check` plus the `defineConfig` wrapper**, which types the `Yarn` argument. The `@type` JSDoc annotation shown in [Yarn's docs](https://yarnpkg.com/features/constraints#typescript-support) is not what enables it: without `// @ts-check` nothing is checked at all, and with it the annotation changes nothing. Prettier's glob covers `cjs`, so formatting is enforced, but the file sits outside `tsc` and `eslint:root` (both glob `*.ts`), so type and lint checking are editor-only — adding it to a tsconfig with `allowJs` would extend the type check to CI. Client must support browsers released within the last 5 years: `client/.browserslistrc` is generated by `yarn update-browsers`, which pins the oldest version per browser family that window resolves to on the day it runs, so the supported set moves only when the script is run and never because a date passed between two CI runs of the same commit.

**TypeScript is installed twice.** `@typescript/native` (an alias of `typescript@7`) provides the `tsc` every type-check script runs, while `typescript` itself is aliased to `@typescript/typescript6`: TypeScript 7 has no JavaScript API, and typescript-eslint and the other tools that load one still need 6. Keep `typescript` on that alias until those tools support 7. The `node_modules/typescript/lib` it leaves has no `tsserver.js`, so an editor pointed there needs `node_modules/@typescript/old/lib` instead.

## Code Style

- **Wording rules are linted**, so fix what lint reports rather than suppressing it. `eslint-rules/prose.ts` holds the patterns once: `konsti/prose` checks comments, strings, JSX text and test names (including the names in a `test.each` or `test.for` table written inline, not one passed in as a variable), and `konsti/markdown-prose` (through `@eslint/markdown`) checks Markdown prose and raw HTML text outside code spans and the agent instruction files (CLAUDE.md files and skills). Markdown is linted only where the eslint scripts reach, so a Markdown file added outside the root `eslint:root` paths needs its directory added there. **MDX prose is not checked:** eslint-mdx hands ESLint only an MDX file's JSX, ESM and comments, never its Markdown paragraphs, so the wording in `client/src/markdown/*.mdx` (the FAQ and instructions) is held to these rules by hand. Both reject the em dash character (—), "FCFS" and unhyphenated "signup", except that in string literals "signup" is checked only in test names and locale files; `konsti/prose` also rejects comments naming a `CLAUDE.md` or citing a design rule by number. The JavaScript and TypeScript configs are scoped to `codeFiles` in `eslint.config.ts`, because ESLint refuses to run their rules on the Markdown language. CLAUDE.md files and skills keep their established em dash style.
- **Prefer keeping an unused variable over an `eslint-disable`.** When a rule fires only because something is declared but never read, declare it anyway and let `no-unused-vars` ignore it, rather than suppressing the rule. Unused function arguments and destructured array elements take a leading underscore (`_foo`); a `useState` pair whose setter is never called keeps the conventional `setValue` name, which `react/hook-use-state` requires and `destructuredArrayIgnorePattern` therefore also ignores. Both patterns are in the root `eslint.config.ts`. The point is that the rule keeps applying to the rest of the file, where a suppression comment silently stops mattering as the code around it moves.
- **An indexed element may be missing** (`noUncheckedIndexedAccess`), so handle the missing case, or use `find` or `for...of` instead of an index. Only tests and the lottery algorithms may use the non-null assertion `!`: in a test a missing element fails it by itself, and in the algorithms an assertion leaves the running code unchanged.
- **One assertion per `expect`** (`&&` inside `expect` is a lint error). When the `&&` was narrowing a discriminated union, assert the whole object instead: `expect(body).toEqual({ status: "success", assignmentRuns: [] })`.
- **Prefer an explicit `return` over an expression-bodied arrow function.** Write `(x) => { return f(x); }`, not `(x) => f(x)`, for any function declared with `const`. Short inline callbacks passed straight to `filter`/`map` and the like may stay as expressions.
- **Import order is automated** by `@trivago/prettier-plugin-sort-imports` (root `prettier.config.ts`): builtins, npm packages, `shared/*`, workspace aliases (`client/*`, `server/*`, `playwright/*`, `scripts/*`, `assets/*`), then relative. Don't hand-order imports and don't add an ESLint ordering rule alongside it. Side-effect imports (`import "…"` with no bindings) are pinned where they're written, because some of them must run before their dependents — keep a comment saying why when the position matters.

### Comments

Comment only what the code cannot say for itself. The bar is: would a competent reader be surprised, or waste time working out why this is here? Code should be self-documenting — needing a comment to explain _what_ it does is a sign to refactor, so prefer a clearer name or a smaller function over a comment that props up unclear code. Everything below applies to doc comments exactly as to inline comments: a doc comment restating the function's name earns its place no more than a line comment restating the line.

Worth a comment:

- Workarounds for a bug in a library, a browser or the platform — say what breaks without it.
- Non-obvious API behaviour, e.g. a Mongoose `findOneAndUpdate` returning the pre-update document unless `new: true` is passed.
- A complex regex or a dense expression — say what it matches or computes.
- Coupling that is invisible from the file you are in. State the constraint, not the fact: "this must stay in sync with the client-side check because it relies on it" earns its place; "this matches the client-side check" is trivia.
- A deliberate choice that looks wrong, e.g. a test that waits out an animation, or a cache keyed by something coarser than the current value.
- Intent in tests — it is often hard to see from the data setup which case is being exercised.

Not worth a comment:

- Restating the line below it (`// clamp to 240` above a `Math.max(240, …)`) or narrating structure (`// build the rows`, `// the button`).
- Explaining standard language or framework behaviour, or justifying an ordinary design choice nobody would question.
- Notes about what changed ("<- now supports xyz") or how the code used to work — that's what git history is for. Comments document how the code works now.
- Responses to the current prompt or task — tell the user instead.
- Rationale that belongs in the issue, a design doc or an ADR: alternatives considered, why a rejected approach was rejected, notes from a design session.
- The same explanation in two places (a module doc and again at the call site).
- How a function is built, in that function's doc comment. A note about an implementation choice goes at the line that makes it, where someone about to change that line will see it.
- References to something that appears nowhere in the codebase, unless the comment says where to look.

When a comment does earn its place:

- Write for a reader who has only this file, not for one who shares your working context (the ticket, an external schema, the unit of a config field).
- Reread each comment cold, as a standalone sentence. A relative clause with an ambiguous referent or a fragment with an unclear subject is a defect even when the content is right.
- Apply all of this while writing, not in a separate pass. A later pruning pass over your own comments tests redundancy, not comprehensibility, so ambiguity survives it.
- Don't end a code comment with a period when it is a single sentence, however many lines it wraps over: write `// This is a comment`, not `// This is a comment.` **A comment of several sentences ends every one of them with a period, the last included** — the sentences before it already carry one, so dropping the final one just reads as a typo.
- **Keep code comments short — three lines is a lot, and a blank `//` line separating paragraphs means it is already too long.** State the non-obvious constraint or reason and stop. Leave out: what the code plainly does, benchmark numbers, worked examples of the failure, and the reasoning that led to the decision. One clause per reason is usually enough — "cached because every visible row asks the same question" earns its place; a paragraph explaining which rows, how often, and what the measured cost was does not. If a rule genuinely needs paragraphs, it belongs in the relevant `CLAUDE.md` or in [docs/en/lottery-design-rules.md](docs/en/lottery-design-rules.md) — and the code comment then says the short version, or nothing, rather than sending the reader somewhere else.
- Don't reference other files or components by name in code comments — renames and restructuring make them stale. Describe the role instead: "exported so callers can check...", not "exported so ProgramItemEntry can check...".
- **Never point a code comment at a `CLAUDE.md`** (lint enforces it). State the constraint the reader needs right there, in a clause.
- **Don't cite a design rule by number in a code comment either** (lint enforces it): numbers change. State the substance instead: "a program item being lotteried holds no direct sign-ups", not "(rule 8)".
- When making changes, leave existing comments in place unless the change makes them invalid.

## Terminology

- Write **"sign-up"**, hyphenated, in prose, comments, test names and UI text (lint enforces it, along with writing "first-come-first-served" in full rather than "FCFS"). Identifiers keep their camelCase spelling (`directSignupProgramItemId`, `lotterySignups`).
- **Always say which sign-up you mean.** "Sign-up" on its own is ambiguous between the two the app has, so qualify it as **lottery sign-up** or **direct sign-up** (both defined in [docs/terminology.md](docs/terminology.md)). This matters most in test names, where the kind is usually the thing being pinned: "should allow direct sign-up before its schedule opens", not "should allow signup before its schedule opens".

## Git Commits

- **Don't commit unless asked.** Finish the work and leave it in the working tree so it can be reviewed as a whole; the same goes for pushing and for rewriting history (rebasing, squashing, amending). Report what changed instead, and wait to be told.
- Keep the message body to **at most two sentences** after the subject line: state what was wrong and what the change does, not the full reasoning behind it.
- Don't add a `Co-Authored-By: Claude ...` trailer (or any AI co-author line) to commit messages — keep the message plain, ending at the body.
- Don't reference CLAUDE.md (or its guidance) in commit messages — describe the change itself, not the doc it follows.
- Don't leave a `(cherry picked from commit ...)` trailer in the message: use plain `git cherry-pick`, never `-x`. When history is rebuilt (reordering or squashing a branch), the referenced hashes are the ones being replaced, so the trailer points at commits that no longer exist.

## Cross-Cutting Concerns

### Client-Server Communication

REST API over `fetch` (the client uses a hand-rolled wrapper, not axios). All endpoints are prefixed with `/api` (auth routes under `/auth`). Endpoint constants (`ApiEndpoint`, `ApiDevEndpoint`, `AuthEndpoint`) are defined in `shared/constants/apiEndpoints.ts`; request/response schemas live in `shared/types/api/...` (dev/test variants in `shared/test-types/api/...`). Dev client runs on port 8000, production server on port 5000 — in a git worktree both shift by an automatically assigned per-worktree `PORT_OFFSET` (`scripts/portOffset.ts`; see "Running multiple local instances" in the README). Client-side detail is in [client/CLAUDE.md](client/CLAUDE.md); server routes/middleware in [server/CLAUDE.md](server/CLAUDE.md).

### Database Lifecycle (no migrations)

Each convention runs its own MongoDB instance for the duration of the event only; afterwards the DB is dumped and the instance is torn down. There is no long-lived production DB and no cross-event continuity, so **schema/enum changes don't need migrations** — change the code and let the next event start with a fresh DB. **Do not add migration scripts, startup migration hooks, or backwards-compatibility shims.** DB mechanics and the past-event datafiles are documented in [server/CLAUDE.md](server/CLAUDE.md).

**Browser storage follows the same no-migrations model via event-prefixed keys.** Browsers keep localStorage across deploys and events on the same domain, so every Konsti storage key carries the `konsti-<eventName>-<eventYear>` prefix from `shared/constants/browserStorage.ts`, and `resetStaleEventStorage()` removes previous events' keys on page load. Old events' data is never read, so storage shape changes between events need no migration or compat handling — but don't change persisted shapes mid-event: a strict parse failure clears the session and logs users out. See "Local/session storage" in [client/CLAUDE.md](client/CLAUDE.md).

### Rate Limiting

There is **no application-level rate limiting**, by design — see [server/CLAUDE.md](server/CLAUDE.md) for the rationale (shared-NAT venue WiFi; avoiding login lockout abuse).

### GitHub Actions

Four workflows in `.github/workflows/`: `test.yml` (lint, type check, unit and E2E tests on PRs and main, plus one spec through the coverage pipeline as a smoke test), `coverage.yml` (combined coverage report on main), `deploy.yml` (image build and skaffold deploy to staging on push, to either environment via workflow_dispatch) and `browserstack.yml` (the real-device Safari check from `browserstack/`, on PRs that touch the page-resume client code or `browserstack/` and via workflow_dispatch; it needs the `BROWSERSTACK_USERNAME` and `BROWSERSTACK_ACCESS_KEY` repository secrets and skips fork PRs, which get none). Conventions that hold across them:

- **Every job has `timeout-minutes`.** `deploy.yml`, `coverage.yml` and `browserstack.yml` have `concurrency` groups (`browserstack.yml` uses one group for all branches and never cancels a running job, since each run holds most of the BrowserStack sessions and a cancelled run leaves them open until they idle out; a newer run still replaces a waiting one); `test.yml` deliberately has none and must not cancel superseded runs: dependency updates are pushed one commit at a time without waiting for CI, and the per-commit results are what show which update broke it. A job that needs Node.js checks out and then calls the local `.github/actions/setup` action, which holds setup-node and the hardened `yarn --immutable` once — don't repeat those steps in a job. The one exception is `merge-reports` in `test.yml`, which runs only the pinned Playwright CLI through `npx` on the runner's preinstalled Node: it sits on the critical path after the last e2e job, and the install took longer than the merge. A job that runs Playwright installs its browsers with the local `.github/actions/playwright-browsers` action, which caches both the browsers and their Ubuntu packages (see [playwright/CLAUDE.md](playwright/CLAUDE.md)).
- **Keep the job count down.** The con2 organization is on GitHub's Free plan, which runs at most 20 jobs at once across all its repos, and a push to main starts Build, Coverage and Deploy together. A job over the limit queues: a PR run behind a main push has been measured waiting 80s for a runner. Add a job only when its work cannot ride along in an existing one, as the PR's Docker image check does in `build-and-test`, and keep main-only workflows such as Coverage on few shards.
- **Actions are pinned to a commit sha** with the release version in a trailing comment. Bump them with `yarn update-actions` (actions-up), never by hand and never back to a tag. Its `--min-age 7` matches Yarn's seven-day `npmMinimalAgeGate`, so keep the two in step. actions-up does not track `docker://` references; those are image references and belong to `yarn update-images` below.
- **Deploy job tools are version-pinned by hand.** skaffold, kubectl, emskaffolden and setuptools are pinned in the deploy job's `env` and bumped manually; no tool tracks them. The downloaded binaries are deliberately not checksum-verified: the providers are trusted, so don't add sha256 checks.
- **Image references are pinned by digest** — the Node base image in the `Dockerfile` and `docker://` actions in the workflows and local actions. `yarn update-images` resolves each tag's current digest and rewrites the line, and writes a `# Built <date> on <distro>` line above it (generated, never edited by hand; the distro carries its release unless it is a rolling one such as Wolfi, and when Docker cannot run the image the line is kept for an unchanged digest and removed for a new one); the version in the tag itself is edited by hand, then the script run again. Commit the result: a republished base image reaches production through a commit, not through a redeploy, which rebuilds the same bytes.
- **Never re-run only the deploy job.** The image tag and `APP_BUILD_TIME` are chosen in the build job at deploy time so clients pick up a rollback as the newest deployment (see "App update notification" in [client/CLAUDE.md](client/CLAUDE.md)); re-running the deploy job alone reuses the old build and clients never see the change. A workflow_dispatch always deploys main HEAD, so rolling back to an older commit means either "Re-run all jobs" on that commit's green Deploy run or a revert on main. The deploy job hands skaffold the fully qualified `ghcr.io/con2/konsti:<tag>@<digest>` through `--images`, so skaffold's default repo is never applied: don't reintroduce `SKAFFOLD_DEFAULT_REPO`, the registry path belongs in the image step alone.
- **Layout:** blank lines between steps and none between job keys; a job comment sits under the job key; `name` on every step; one-line `run` commands without a block scalar; `if` before `uses`; `${{ }}` around an `if` only when the expression starts with `!`, which YAML would otherwise read as a tag.
- **actionlint** runs in the lint job and locally via Docker: `docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint:1.7.12` (on Git Bash prefix with `MSYS_NO_PATHCONV=1` and pass `$(cygpath -w "$PWD")`).
- **zizmor** runs next to it for security misconfigurations (template injection, persisted checkout credentials, risky triggers): `docker run --rm -v "$PWD:/repo" -w /repo ghcr.io/zizmorcore/zizmor:1.32.0 --offline .`, with the same Git Bash prefix. Every checkout sets `persist-credentials: false`, since no job pushes; pass `${{ }}` into a `run` through `env:` rather than inline. `.github/zizmor.yml` disables `self-repository`, whose `$/` path fix actionlint rejects.

### Combined Code Coverage

`yarn coverage` builds one istanbul report for the whole project from both the vitest unit tests and the Playwright E2E suite. How the pipeline is wired - the three stages, the projection of E2E hits onto the vitest maps, the shared glob module, and the CI job - is documented in the `coverage-pipeline` skill.

## Test Data Credentials

- Admin: `admin:test`
- Regular users: `test1:test`, `test2:test`, `test3:test`
- Group users: `group1:test`, `group2:test`, `group3:test`
- Helper: `helper:test`
