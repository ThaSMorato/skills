---
name: tm-tickets
description: "Break an FDD into tracer-bullet tickets with blocking edges, then publish them (local files or a real tracker)."
---

> **Codex.** Paths that start with `references/` are inside this skill's folder (the folder of this `SKILL.md`);
> in a shell command, write them as absolute paths. A stage named `$thasmorato-skills:tm-<name>` is another entry
> of this plugin: tell the owner to run it, never run it yourself.
>
> A command or an agent that takes time is waited on **once**: give `exec_command` or `write_stdin` the longest
> `yield_time_ms` the command could need (a test suite takes minutes: ask for them, never for one second), and call
> `wait_agent` once for an agent. When a wait returns before the command ends, wait again with the same long value:
> a second long wait, never a run of short polls.
> Every poll re-sends this whole conversation and learns nothing. Send a progress `send_message` when a step
> finishes, not while it runs.
>
> Read **one document per command**, and never ask for less output than the default. A list of sources in a stage is
> read one at a time, never in a single `cat`. When a result says `truncated output`, its middle was cut: read the
> missing lines by range (`sed -n '<from>,<to>p' <file>`) before acting on the document.

> **Codex setup.** This stage spawns plugin subagents. Before anything else, read
> `~/.codex/thasmorato-skills.json` (or `$CODEX_HOME/thasmorato-skills.json`). If it is missing or its `version`
> is not `0.7.3`, stop and tell the owner to run `$thasmorato-skills:tm-setup`, then this stage again.
> Plugin subagents carry the `tm-` prefix: their `agent_type` is `tm-` followed by the agent's name.

**Argument** (the text after the skill name): <feature name or slug> (or a path/issue reference)


Break the feature's design into a set of **tickets**: tracer-bullet vertical slices, each declaring the tickets that **block** it. This is interactive: quiz the user before publishing anything.

> Read the `asking` skill (`references/skills/asking/index.md`) before you report or ask.

A ticket may be executed by an agent **or picked up by the owner**, so it carries the why and the constraints, not only the instruction. `references/templates/ticket.md` is the contract.

## 1. Gather context
Read `docs/features/<feature>/fdd.md` for: the text after the skill name (or the reference passed as an argument), and the feature's criteria for this effort, `.scratch/<effort>/criteria/<feature>.md` (the effort is the one whose decomposition lists the feature; with several, ask which). The FDD says how the feature works; the criteria say what this effort must make true, and every ticket AC names the criterion it comes from, `(from <F-id> AC-n)`. Also read `docs/architecture/boundaries.md` (the components this feature may touch and the edges it may add), the relevant `docs/adr/*.md`, and `CONTEXT.md`. If no FDD or no criteria file exists, tell the user to run `$thasmorato-skills:tm-fdd` first.

Read `docs/guidelines.md` too, if it exists, and load what its routing table names for the code this feature will touch: the stack guides and `testing-guide-<project>`. Every ticket declares a `Test seam`, and what a seam can be (a request spec, a component test, a service object's public method) is decided by the stack and by this project's testing guide, not by the FDD alone.

Read this feature's row in `docs/features/README.md` and in the decomposition that lists it (`.scratch/*/decomposition.md`) too, if they exist. You can only see **one** feature's FDD, so its **`Depends on`** column is the only place a cross-feature blocker is written down: a ticket here that needs something another feature delivers must say so, even though that blocker lives outside the graph you are about to build. Its **`Not delivering`** bound feeds the tickets' exclusions.

## 2. Explore the codebase
**Required whenever code exists**; optional only on an empty repository. A ticket written without looking asks for things that are already built, and every stage below it elaborates that request instead of questioning it.

For each capability the FDD describes, grep the domain nouns and the likely symbol names before writing a ticket that says "build". Then say, per ticket, **what already exists that it can reuse**, and where the answer is "most of it", the ticket is a wiring job and should be written as one.

Look for **prefactoring** opportunities too: "make the change easy, then make the easy change."

## 3. Draft vertical slices
Each slice cuts a **narrow but complete** path through every layer (schema, API, UI, tests): vertical, never a horizontal slice of one layer. A completed slice is **demoable on its own**. Prefactoring goes first. Give each ticket its **blocking edges**.

**Size by the seam.** The FDD declares its test seams in a required section; **one ticket crosses one seam end to end**, and so **the number of tickets should be close to the number of seams.** Seven tickets over two seams means five are slicing *within* a seam, which is the plan's job one level down. The seam is observable at planning time, comparable between tickets, and already written down. "Fits one context window" is none of those, and the SI-based implement loop made it obsolete anyway: the unit that must fit a context is the SI, not the ticket. Where a feature has one seam for everything, prefer fewer, larger tickets: split only where a part can be demoed and verified alone.

**A ticket is not a test point.** Slices that share a layer or a screen go in one ticket; the AC list is where the test points live. When a sibling feature was already broken down, start from its grouping and say so.

**Size has a floor, not just a ceiling.** A ticket is too small when nothing observable changes through its seam ("add a test"), or when none of its ACs traces to a feature criterion ("change a constant"). Either of those belongs inside another ticket's plan, as an SI or as a step of one.

**Size relatively.** After drafting, put the tickets side by side and compare them to each other, not to an absolute limit. Comparison is far more reliable than estimation, for a model and for a person, and dispersion is what actually goes wrong here.

**Follow-ups stay out of the set.** Work the drafting finds outside the request (a placeholder for later, an improvement next door) goes to `.scratch/<feature-slug>/follow-ups.md`, one line each with why, unnumbered and outside `issues/`. The set holds only what was asked; the gate names the follow-ups separately.

**Mark the type.** A **structural** ticket (prefactoring, expand/migrate/contract) changes shape and not behavior: existing tests stay unchanged and stay green, and that is verifiable at review. A **behavioral** ticket changes what the system does: visual conformity to a spec and QA findings included. **`bugfix`** is only for a regression whose cause still has to be found: its Source is a `$thasmorato-skills:tm-diagnose` file. A defect whose fix is already known is behavioral.

**Wide-refactor exception:** a single mechanical change whose blast radius breaks thousands of call sites can't land green as a vertical slice. Sequence it **expand → migrate (batches, each blocked by expand) → contract (blocked by every batch)**, all structural; if batches can't stay green alone, share an integration branch that all block a final integrate-and-verify ticket. The **contract** ticket, the one that removes the old shape, carries an acceptance criterion of **zero remaining consumers**, with the evidence named: no calls in the logs over an agreed window, no import in any consumer, no failing consumer contract test. Removing on the belief that nobody uses it is how a published contract breaks.

## 4. Write the set
Every reference a ticket makes to another document (the FDD and criteria in `Source`, the feature criterion behind each AC, a constraining ADR) is a relative link to its file, by `references/skills/doc-validate/links.md`.

Write **local files** first, always, even when the tickets will end up in a tracker: one file per ticket under `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01` in dependency order, each filling `references/templates/ticket.md`. Number the acceptance criteria `AC-1`, `AC-2`. `$thasmorato-skills:tm-plan` maps each to an SI and `$thasmorato-skills:tm-plan-validate` checks the coverage by id, which it cannot do against unlabelled bullets.

Write `.scratch/<feature-slug>/request-trace.md` beside them, starting with a frontmatter that pins the request it traced: `source` (the file, or `message` for a request typed in the conversation, copied into the trace's `## Request` section), `source_sha256` (`shasum -a 256` of the file, or of the copied text) and `source_mtime`. A request edited after the tickets were cut is the drift the later stages check for. Then one row per part of the owner's request (their message, `task.md`, the brief, an image or document they supplied), quoted, with the ticket and AC that cover it:

```markdown
| # | Part of the request (quoted) | From | Covered by | Status |
|---|---|---|---|---|
| 1 | "<the owner's words>" | task.md | 02 · AC-3 | covered |
| 2 | "<the owner's words>" | message | none | deferred: > Decided: <why> — owner, <date> |
```

A part is `covered`, or `excluded`/`deferred` only with the owner's `> Decided:`. An AC that goes wider than the part it covers, or a part dropped, rewritten or deferred, is raised at the gate, never settled in the draft. Copy the owner supplied (text in an image, a document) enters the ticket as `> Decided:` with its source, never as `> Assumed:`.

The set is validated by `$thasmorato-skills:tm-tickets-validate`, which the owner runs: coverage against the FDD, invention, tickets too big or too small, several tickets on one seam, blocking cycles and dispersion. This stage never runs it, and never loops until a set passes: authoring and verification stay apart, as in the code phase.

## 5. Quiz the user
Present the breakdown as a numbered list (per ticket: **Title**, **Type**, **Seam**, **Blocked by**, **What it delivers**, **estimated SIs** at `$thasmorato-skills:tm-plan`'s grain, which is one SI per check at one seam, merged as coarsely as `ticket-plan` merges them), headed by the **tickets-to-seams count**, the number of tickets and the total of SIs this will create, both in words, and any request part not `covered`. The coarsest set that clears the floor is the `(Recommended)` answer. The follow-ups are listed after, as their own question. Ask (merges and splits as a multi-select):
1. Is the granularity right?
2. **Are these comparable to each other?** Show the sizes side by side. This is the question that catches dispersion; asking only about the set as a whole never does.
3. Are the blocking edges genuine gates?
4. Should any be merged or split?

Every change edits the files. Iterate until the user approves the set, record it in `request-trace.md` under `## Slicing` as `> Decided: <the ticket count and the merges or splits the owner chose> — owner, <YYYY-MM-DD>`, then stop and tell them the next command, which they run: **`$thasmorato-skills:tm-tickets-validate <feature>`**. The set is not ready for `$thasmorato-skills:tm-design` until it reports `clean`.

## 6. Publish (blockers first)
The local files are the default and are already written. If the user asks for a real tracker (GitHub, etc.) and a remote exists, publish only a set that `.scratch/<feature-slug>/tickets-validation.md` reports `clean` for (when it does not, say that `$thasmorato-skills:tm-tickets-validate <feature>` comes first, for the owner to run), one issue per ticket in dependency order using native blocking links. Never close or modify a parent issue. Whether to create them now is its own question, asked after the set's gate and never folded into the approval: what it creates (one issue per ticket, the blocking links) and what deferring costs (nothing: the local files stay the source). Write each issue's id into its ticket's `Tracker:` line; until then the line says `none (local only)`.

Avoid file paths and code snippets: they go stale; the exception is a decision-encoding snippet from a prototype, trimmed to the decision.

The frontmatter's `gear` is the gear `$thasmorato-skills:tm-flow` confirmed for this feature (`full` or `feature`, since this command needs an FDD), or `full` when this runs standalone; `type` is the ticket's type, and `acs` the number of its AC-N lines, rewritten whenever a criterion is added or removed.

`Status` starts `ready` for unblocked tickets and `blocked` for the rest. It records **readiness, not who executes**: the old `ready-for-agent` presumed the executor, and the owner picking the ticket up made the field a lie.

Work the **frontier**: any ticket whose blockers are all done: `$thasmorato-skills:tm-design` → `$thasmorato-skills:tm-plan` → `$thasmorato-skills:tm-plan-validate` → `$thasmorato-skills:tm-implement` → `$thasmorato-skills:tm-review`.
