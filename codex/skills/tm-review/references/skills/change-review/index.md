---
name: change-review
description: Review a change across narrow lenses in parallel, synthesize what they found, and verify every finding against the code before the owner decides what to fix. Use from $thasmorato-skills:tm-review, after $thasmorato-skills:tm-implement finishes a ticket.
disable-model-invocation: true
user-invocable: false
---

`$thasmorato-skills:tm-review [<ticket slug>] [<fixed point>]` reviews the diff between `HEAD` and the fixed point.

## 1. Preflight
**What the disk says is not asked.** With no fixed point, take the `fixed_point` of the ticket's review file; with no review yet, the `base` that `node "references/scripts/blocker-state.mjs" <ticket file>` prints. Say which it was. With neither a slug nor a fixed point, ask for the ticket. Then confirm the fixed point resolves (`git rev-parse`) and the diff is non-empty: a bad ref or an empty diff fails here, not inside six agents.

**Uncommitted work.** With `--worktree <manifest>` (the list of files `$thasmorato-skills:tm-implement` wrote to `.scratch/<feature-slug>/plans/<NN>-<slug>/manifest.txt`), the review compares the working tree with the fixed point for exactly the manifest's files: `git diff <fixed-point> -- <files>` for the tracked ones, and `git diff --no-index /dev/null <file>` for each new one. A change outside the manifest is someone else's (another session, the owner's own edit): it stays out of the diff and out of the findings, as it does in the committed mode; tell every lens so, and name it once in the report as outside this review. Without the flag, when the ticket's `manifest.txt` exists and its files have uncommitted changes, the review runs in this mode on that manifest, and says so. **Never commit to satisfy this preflight**: committing is the owner's call, and a commit made to get a non-empty diff takes it from them.

**A round after the first.** When the ticket already has a review file and this is not `--second-opinion`, read `references/skills/change-review/rounds.md` before the diff: the round before is kept, and each lens gets it with what changed since.

**Second opinion.** With `--second-opinion`, read `references/skills/change-review/second-opinion.md` before the diff: it says what this run is and what it must not read.

## 2. Compute the diff once
Write `git diff <fixed-point>...HEAD` (three-dot, vs the merge-base) to a scratch file, and collect the commit list; in worktree mode, write the manifest's diff from the preflight instead, to `.scratch/<feature-slug>/reviews/<NN>-<slug>.run-<n>.diff` (`<n>`: this round's `run`), and say there are no commits yet: the next round compares with that file. Every reviewer receives **the path to that file**, not the instruction to compute it: nine agents each running the same diff is nine times the cost for one result, and the same work redone by every lens.

Beside it, write the list of changed files (`git diff --name-only <fixed-point>...HEAD`; in worktree mode, the manifest) and resolve the standard once: read the routing table of `docs/guidelines.md` and keep the stack guides whose file patterns match a changed file. Every lens receives the file list; `review-standards` receives the guides by path, and reads the router's Non-negotiables itself, which no guide carries. A lens that resolves them itself reads the router and every guide again on each review.

## 3. Fan out
**Before dispatching, read `references/skills/change-review/dispatch.md`**: which lenses this diff leaves out, and what every lens is told.

Call the `spawn_agent` tool once per lens below, all **at once** (at most 6 running together; wait for every one) so they run in parallel. Each is narrow on purpose: a narrow lens can be held to *"every rule, against every changed hunk"*, which is a bar no agent doing five jobs can meet. Give each one the diff path, the list of changed files, the fixed point, and the artifacts its own definition names.

| Agent | Lens |
|---|---|
| `review-quality` | code smells and clean-code, together |
| `review-tests` | criteria coverage, seams, determinism, the test DSL |
| `review-security` | CWE-level weaknesses |
| `review-spec` | plan / ticket / FDD: all of it, and only it |
| `review-standards` | the repo's own guidelines, stack guides, ADRs, glossary |
| `review-architecture` | boundary contract, cycles, detail leaking into policy |
| `review-data` | **only when the diff touches code that reads or writes a database, a cache, a queue or a remote service, or a migration**: what each line costs against real data: N+1, queries in loops, indexes, unbounded reads, transactions, caches |
| `review-docs` | documentation the diff made false: README steps, env vars, flags, described behavior |
| `review-ui` | **only when the diff touches UI code**: keyboard, focus, accessible names, contrast, loading/empty/error states, layout shift, slow interactions |

**Pass the findings earlier tickets left open.** From the latest review of each earlier ticket (`.scratch/<feature-slug>/reviews/<NN>-<slug>.md`), the findings the verifier confirmed and not fixed (deferred, or left for later) that sit in files this diff touches go to the lens that raised them, as leads: whether this diff fixed, kept or worsened each one. A finding confirmed and not fixed that nobody passes on is rediscovered as new, or never again.

If `$thasmorato-skills:tm-trim` ran, `.scratch/<feature-slug>/trim/<NN>-<slug>.md` has an **Unrequested behavior** section: hand it to `review-spec` as leads (behavior in the diff that no AC asked for, which trimming could not cut because cutting it changes behavior). Leads, not findings: the lens confirms each against the plan and the ticket like anything else.

## 4. Synthesize: this step is not optional
Narrow agents trade precision for recall, and the two costs land here:

- **Duplicates.** A long function is Long Function to the quality lens and a missed convention to the standards lens. Group findings by `file:line`, merge the ones that are the same finding, and keep the clearest naming.
- **Primed findings.** Each agent is looking for its own subject and will produce plausible material on demand. **Drop any finding without a named rule and a concrete failure scenario**: that is the filter, and applying it is most of what this step does. A finding that carries `No written standard` has no rule to name and stands on its failure scenario alone: it stays.
- **Severity drift.** Each lens believes its own subject matters most. Re-rank across all of them on the shared scale, judging by consequence rather than by which agent reported it. **Lowering a lens's severity needs a reason in the finding:** a `- **Mitigated by:**` line naming what contains it (`file:line` of the guard, the constraint, the caller that never passes that value). With nothing to cite, the lens's severity stands. Findings about **data loss, security or money are never lowered** in synthesis; only the verifier's code check can refute them.

## 5. Persist
Write the merged findings to `.scratch/<feature-slug>/reviews/<NN>-<slug>.md` (with `--second-opinion`, to the `.second-opinion.md` beside it), most-severe first. Give each one `file:line`, the rule it violates, the failure scenario, the fix, and a `- **Lenses:** <lens>, <lens>` line naming every lens that raised it; merged duplicates keep all their lenses. The frontmatter and what each count means are in `references/skills/change-review/review-file.md`: read it and write the file as it shows.

Without the file, a review's findings live only in this conversation and are gone at the next `/compact`. `$thasmorato-skills:tm-retro` reads these across a whole epic to find the finding that **repeats**; and a finding that recurs across tickets is a standard that should move into a stack guide or a rule, which is a conclusion no single review can reach.

## 6. Verify against the code: before the user sees anything
Call the `spawn_agent` tool with `agent_type = "tm-review-verifier"`, passing the review file, the diff file and the fixed point. It opens every cited location and annotates each finding with a verdict backed by code: `confirmed`, `wrong location`, `rule does not apply`, `impossible scenario`, `already handled`, `duplicate` or `pre-existing`. Write what it returns into the review file: a `- **Verdict:** <verdict>: <evidence>` line under each finding, and its `verdicts`, `refuted_by_lens` and `precedents` counts in the frontmatter. Leave `findings`, `by_severity` and `by_lens` as they are: they count what the lenses raised, and the verdicts are a separate column.

Synthesis filters findings by what they say about themselves; this filters them by what the repository says. One verifier sees the whole set, which is what lets it call a `duplicate`. It **never deletes**: in doubt, a finding stays `confirmed`, because a false positive costs a minute of reading and a false negative ships.

## 7. Report
Show the findings **ordered by verdict, then severity**: `confirmed` first, then `pre-existing` (real, but not this change's work), then the refuted ones and duplicates last, each with its one line of evidence. Nothing is hidden: the user may disagree with a verdict, and the finding is still there to act on. Then add a one-line note per lens saying what it covered, and name any lens that was skipped or that reported having no standard to apply.

When a finding is `confirmed` or `pre-existing`, read `references/skills/change-review/fixing.md` and follow it: the owner decides what to fix, and the fixes are made in this run. Then the next steps are `/new`, then the optional `$thasmorato-skills:tm-tidy <slug> <fixed point>`, then `$thasmorato-skills:tm-acceptance <slug>` (after the last production change), then `$thasmorato-skills:tm-pr <slug> <fixed point>` for the pull request body.

## 8. Second opinion
Once the review is closed, read `references/skills/change-review/second-opinion.md` and follow its *After the review is closed*.
