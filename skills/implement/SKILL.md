---
name: implement
description: Execute a validated plan one Step Implementation at a time, test-first (red → green → refactor), run the SI's tests, then STOP and wait before the next SI. Use after /tm-plan-validate reports clean.
disable-model-invocation: true
user-invocable: false
---

> Read by path, not loaded: `${CLAUDE_PLUGIN_ROOT}` in this file is the plugin root, the folder that holds the `skills/` this file is in.

Execute a plan **SI by SI**. The plan is the contract; this skill follows the technical decisions, it does not make them. An SI is done only when its code exists **and** (if it has a Tests section) its tests pass.

## Input
`/tm-implement <slug> [continuous] [unattended]` → resolve `.scratch/<feature-slug>/plans/<NN>-<slug>/plan.md`. If missing, abort: *"No plan at <path>. Run /tm-plan then /tm-plan-validate first."*

`continuous` (only when the user asks for it upfront: "run all", "autopilot", "don't pause") skips the pause of step 6, and so does a standing answer for gate `implement: pause`.

## Every entry: before touching code
Read `${CLAUDE_PLUGIN_ROOT}/skills/implement/preflight.md` and run its checks, on a resumed run too. Then look for the sibling `progress.md`:
- **Fresh run** (no `progress.md`): read `${CLAUDE_PLUGIN_ROOT}/skills/implement/first-run.md` and follow it before the first SI.
- **Resumed run** (`progress.md` is there): read `sis_done` / `sis_total` from its frontmatter and which SIs are marked done, and tell the user: *"Found progress: X/Y SIs done. Resuming at SI-Z."* Create one task per SI, in Dependency-Map order, and mark the done ones complete. Then read its `## Learned` section: it is what earlier SIs found out about this codebase, and a fresh context after `/compact` has no other way to know it.

## Load references
Call the Skill tool with each of: `thasmorato-skills:tdd` (the red → green → refactor doctrine and seam discipline), `thasmorato-skills:testing` (what to test, at which seam, and how to keep tests clean), `thasmorato-skills:code-smells` and `thasmorato-skills:clean-code` (the refactor checklist).

Then load the **project's own guides**, resolved deterministically rather than remembered: read `docs/guidelines.md`'s routing table and load every guide whose file patterns match the files this SI touches: the stack guides (`.claude/skills/<tech>-guide/`) and `testing-guide-<project>` if the repo ships one. Those are additive: they specialize the generic skills, they never replace this loop. Load only what the current SI needs.

## Structural tickets
If the plan's `type` is `structural`, the loop changes shape: there is no red step, because no behavior is being added. **Existing tests are not modified**, and they must stay green after every SI. Refactor production code freely; changing a test to accommodate a structural change means the change was not structural, and that is a stop-and-report, not something to work around.

## The per-SI loop
Run SIs in Dependency-Map order. Never skip ahead; never run two SIs in one pass. For each **pending** SI:

**The SI ends at step 6.** A status message is not an end: until the SI is recorded and its tests pass, keep working through the steps in this turn. And keep the diff to what the SI asks: a point fix changes the lines it fixes, not the module around them. No new abstraction, option or layer the SI does not name; the refactor step cleans what this SI touched, nothing wider.

1. **Read only this SI** (Description, Technical actions, Tests, Mirror, Dependencies, Acceptance criteria). If it has a `Mirror:`, open those lines before writing anything: the new code should read like them. Keep a short checklist in working memory: one item per technical action, one per test file, plus "run tests".
2. **Red**: write the failing test(s) first, at the seam(s) the SI names. Each test verifies real behavior through the public interface; expected values come from an independent source, never recomputed the way the code does. Run them; watch them fail for the right reason. When the plan has an `e2e.md`, the SI that owns an AC writes its end-to-end test from the entry (`new` or `updated`), and fills its `Test` and `Written at`; a `manual` entry's test is never edited.
3. **Green**: write the minimum code to pass. No speculative features. **Then show each new case can fail:** break the behavior its Tests line names, at one place, with `node "${CLAUDE_PLUGIN_ROOT}/scripts/mutate-once.mjs" --file <path> --from <text> --to <text> --log .scratch/<feature-slug>/plans/<NN>-<slug>/mutations/<case>.log -- <the case's test command>`. It refuses a text that does not occur exactly once, puts the file back whatever happens, and its exit status is the verdict: 0 killed, 1 survived, 2 could not run. A survivor means the case asserts nothing about that behavior: fix the case, never the code. A characterization case (one that started green) does not close the SI without its kill.
4. **Refactor: production _and_ tests.** With tests green, clean both:
   - *Production:* run the `code-smells` checklist; leave it cleaner than you found it.
   - *Tests:* they are first-class code and the low-level documentation of this behavior; refactor them too. Enforce F.I.R.S.T. and the single-act rule (one Act per test), and grow the **test DSL** (builders / mother objects, custom matchers, composed results) so each test reads like a spec. Never weaken a test to make it pass.
   - *Docs:* fix, in this SI, every comment, docstring, README line and living-doc line (an FDD contract or rule, a glossary entry) that cites a symbol this SI renamed, removed or changed, and every list a new enum member belongs to; the plan's Deliverables name the ones found up front. When the SI had to depart from the node map (a node, an interface), amend the map file and the docs it touches in this same step, and say so in the SI report: a map left behind tells `/tm-review` to check the wrong contract.
5. **Run this SI's tests only** (not the full suite), **plus the type checker** when the repo has one (`tsc --noEmit`, `mypy`, `go vet`, …), through the test runner: call the Agent tool with `test-runner`, passing the exact commands and the baseline, and read its summary, not the log. A failure it marks `already failing` belongs to the baseline. A type error left for the final verification is found five SIs later, far from the change that caused it; lint and build stay at the end. On a new failure, read `${CLAUDE_PLUGIN_ROOT}/skills/implement/fix-loop.md` and follow it.
6. **Record + STOP.** Mark the task and `progress.md` entry `done` (with test result and any out-of-scope notes). Update the frontmatter in the same edit that marks an SI. An adaptation small enough not to change the design (a name, a path, a compatible type) goes on the SI's `Deviation:` line, where `review-spec` reads it; one that changes a node, an interface or the slicing is not a deviation: stop and send the owner back to `/tm-plan`. If this SI taught you something about the codebase that the next SI would otherwise rediscover (the command that actually runs the tests, a fixture that must be reset, a module that looks unused and is not, a convention the stack guide does not state), add one line under `## Learned`, tagged with the SI. Facts about this repo only: nothing generic, nothing about this SI's own logic. Then:
   - **Default mode:** emit a one-line SI report, then the text for a compaction, one line: `/compact keep: <slug>, SI-N+1 next, <what the next SI needs from this one>; drop: <the logs, the explorations, the dead ends of this SI>`. End with exactly: **"SI-N done. Run `/tm-implement <slug>` to continue with SI-N+1 (or /compact first if context is large)."** Then STOP: no further tool calls. Resuming re-reads `progress.md` and picks up at the next pending SI.
   - **Continuous mode:** emit the SI report and go straight to the next SI's step 1.

Treat the stop as a terminator, not a rhetorical question; starting the next SI without approval is this skill's most common failure.

After the last SI, read `${CLAUDE_PLUGIN_ROOT}/skills/implement/final-verification.md` and follow it.

## Rules
- **Waiting has a deadline.** A wait on something outside the run (a server starting, a container, a long job) states how long it waits and what it does when the time is up; an open wait is a stalled run.
- **One wait per command.** A test run goes to the `test-runner` and is waited on once, for as long as the suite takes. Every check on a command still running re-sends this whole conversation and learns nothing, so a wait that returns early is extended, not repeated every second. Progress is reported once per SI, in the SI report.
- **A message from the owner mid-run gets a one-line answer first**, then the work goes on or stops as the message says. Running on as if nothing was said is the failure.
- The plan is the contract: don't add, drop, or reshape SIs mid-run. If it's wrong, stop and send the user back to `/tm-plan`.
- SI tests during the loop; full suite only at the end.
- Stay in the current SI's scope: note unrelated issues, don't act on them.
- **A visual check needs a browser.** When an SI's Tests names a check in the browser (a computed style, a visual check) and there is no browser tool (searched as `/tm-acceptance` searches for one), the SI is blocked: an `environment` escalation that names the missing tool, never a unit test asserting a class name in its place.
- Never weaken tests, never bypass hooks, never swallow errors.
- **Never suppress a check to get green.** No new `eslint-disable`, `@ts-ignore` / `@ts-expect-error`, `# noqa`, `# type: ignore`, `rubocop:disable`, `//nolint`, skipped or focused tests, and no path added to a check's exception list (`ignorePatterns`, a rule turned off in `overrides`, a `tsconfig` `exclude`). Each is the same bypass as a weakened test. When one is genuinely right (a false positive, a generated file), stop, say why, and add it only on the user's OK, with the reason in the SI's Notes.
