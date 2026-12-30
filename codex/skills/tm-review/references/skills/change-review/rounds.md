> Part of the `change-review` skill (see `references/skills/change-review/index.md`), read when the ticket already has a review file and this run is not `--second-opinion`.

# A round after the first

## Keep the round before
A re-run does not write over the round before it. Before anything is written, copy the review file as it stands to `.scratch/<feature-slug>/reviews/<NN>-<slug>.run-<n>.md`, `<n>` being its `run`. `<NN>-<slug>.md` is always the latest round: it is the file `$thasmorato-skills:tm-flow`, `$thasmorato-skills:tm-retro` and `$thasmorato-skills:tm-pr` read. In worktree mode each round's diff is already kept beside it, as `<NN>-<slug>.run-<n>.diff` (`references/skills/change-review/index.md`, step 2).

## The delta
Compute once what changed since the round before, and write it to a scratch file beside the diff:

- **Committed:** `git diff <reviewed_head>..HEAD`, with the `reviewed_head` of the round before. A record without the field predates it: say so, and run this round as a first review.
- **Worktree:** the hunks of this round's diff that the `.run-<n>.diff` of the round before does not have. With that file missing (a round from before it was kept): say so, and run this round as a first review.

An empty delta means nothing changed since the last round: say so and stop, because a round with nothing new repeats the last one.

## What every lens is told
Every lens receives the full diff, the delta and the record of the round before, with this:

- **The delta is reviewed as a first review:** every rule, against every changed hunk.
- **Outside the delta, the round before already looked.** A finding on a line the delta did not touch is raised only with `- **Escaped round <n>:** <why that round passed it: what it could not see then, or what it did not open>`. A lens that cannot say why does not raise it.
- **A finding the round before settled** (fixed, declined, deferred, refuted) is not raised again unless the delta changed its lines.

In synthesis, a finding outside the delta without its `Escaped round` line is dropped, as one without a named rule or its `No written standard` line is. Count the ones that carry it in `late`: it is how the retro tells what a second round finds in code the first one read.
