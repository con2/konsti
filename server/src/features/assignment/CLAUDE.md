# server/src/features/assignment/CLAUDE.md

Guidance for working on the lottery algorithms. See [server/CLAUDE.md](../../../CLAUDE.md) for how the assignment system around them works ("Assignment System") and [the lottery design rules](../../../../docs/en/lottery-design-rules.md) for the behaviour that is settled.

## The algorithms are critical: take extra care

**The lottery decides who gets a spot, and a mistake here is unfair to attendees in a way nobody may notice during the event.** A wrong result still looks like a valid one. Treat every change to the algorithms as high risk, however small it looks.

This covers everything in `algorithms/`, which holds `eventassigner-js/` (PADG), `eventassigner-random/` and the helper they share, and the code in `padg/`, `random/` and `utils/` that builds their input and reads their result.

- **Change them only to fix a clear error or when the developer asks for it.** Don't refactor, modernize or tidy them as part of other work, and leave them alone when a lint rule would need the running code rewritten.
- **Say so before changing what they do.** Explain what is wrong, which placements would move and which design rule it touches, and let the developer decide first.
- **Look items up by id with `getById`** (`algorithms/getById.ts`), which fails with an error naming the id when the item is missing. The non-null assertion `!` is not allowed here.
- **Keep only algorithm code in `algorithms/`.** Code that loads data, builds input or saves results stays outside it.
- **Keep an algorithm change in its own commit**, apart from any other work, so it can be reviewed and reverted alone.

## Checking a change

Unit tests alone are not enough: they pin small cases, not what happens to a whole event. Run all of these, and report any difference instead of updating the saved numbers to match:

- `yarn workspace server test src/features/assignment`
- `yarn benchmark-assignment --check` compares the algorithms' results on past events with the saved ones.
- `yarn simulate-lottery --event all --algorithm all --check` replays past events' lotteries against the committed baselines. It takes over ten minutes.

Rewrite the saved numbers (`--save`, `--update-baseline`) only once the developer has accepted the new results. Both scripts are described in [server/CLAUDE.md](../../../CLAUDE.md).
