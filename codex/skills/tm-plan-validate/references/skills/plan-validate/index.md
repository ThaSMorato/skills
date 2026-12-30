---
name: plan-validate
description: Validate an implementation plan before coding; check the SIs against the ticket, the node map and the FDD for gaps, ambiguity, dependency cycles, oversized slices, and untestable acceptance criteria, and emit a clean/dirty verdict that gates $thasmorato-skills:tm-implement. Use after $thasmorato-skills:tm-plan.
disable-model-invocation: true
user-invocable: false
---

Read the plan and decide whether it is safe to implement. This skill **finds problems**; it does not fix them and it does not write code.

## Input
`$thasmorato-skills:tm-plan-validate <slug>` → resolve `.scratch/<feature-slug>/plans/<NN>-<slug>/plan.md`. If it does not exist, abort: *"No plan at <path>. Run $thasmorato-skills:tm-plan <ticket> first."*

## Sources
**When `validation.md` already exists**, read `references/skills/plan-validate/delta.md` first: this run judges what changed since that verdict.

Read the plan, and everything it is accountable to:
- **the mechanical check**: `node "references/scripts/plan-check.mjs" <plan.md>`, from the repository root. Each finding it prints is a finding here, under the prefix it carries; a command it lists as `not_judged` is still yours to read;
- **the ticket** it points to: the acceptance criteria and exclusions;
- **the node map** at the `design:` path: the modules, interfaces and seams the plan is supposed to encode;
- **the FDD** the ticket names: the declared test seams and the public contracts;
- **the ADRs, the boundary contract and the stack guides' rules** binding in the area. A guide's router sends you to a rules file by path or by what the code does (returns a failure, keeps state, adds a route): match each SI's actions and each interface the node map declares against its rows, and read every rules file a row names. The router itself binds nothing;
- **the request trace** (`.scratch/<feature-slug>/request-trace.md`), when it exists: every part this ticket covers is owned by an SI through its AC, and every SI traces back to a part or a criterion; a gap either way is `CV` or `IV`, and a source whose hash moved is `IC`;
- **the repository**: the scripts and the CI the Deliverables name, the installed source of every framework or library a test relies on, and the existing tests the plan cites as proof. This stage judges the plan against the code, not only against the documents above it.

## Checks

| ID prefix | Category | The problem it catches |
|---|---|---|
| `IC-N` | Inconsistency | Two SIs, or an SI and the ticket / node map / **FDD** / ADR / boundary contract / guidelines, contradict each other |
| `AMB-N` | Ambiguity | An SI's actions or acceptance criteria can be read two ways that would build different things. The finding **quotes the text and states both readings**; a phrase that is merely vague but admits one sensible build is not an `AMB` |
| `DG-N` | Dependency gap | An SI depends on something no earlier SI produces; or the Dependency Map has a cycle |
| `UT-N` | Untestable | An acceptance criterion no SI's Tests section makes observable, or an SI with real behavior and no seam |
| `CV-N` | Coverage | A ticket acceptance criterion no SI owns |
| `SZ-N` | Oversized SI | An SI that needs two Acts to describe, or spans two seams, or whose actions are a sequence of independent deliverables (each verified by a different check); it violates the single-act rule and will not fit one red-green-refactor cycle. Work one check verifies at one seam is one deliverable |
| `UZ-N` | Undersized SI | An SI with no behavior observable at its seam ("write the test for X", "rename Y", "bump the constant") which is a step of some other SI, not a slice |
| `IV-N` | Invention | An SI that owns no ticket acceptance criterion, so nothing the ticket asked for needs it |
| `DS-N` | Dispersion | The SI owning the most ACs owns more than **3×** as many as the one owning the fewest: the slicing is out of scale with itself |
| `DM-N` | Design divergence | An SI that introduces a module the node map doesn't have, changes an interface the map declares, attaches tests at a seam the map and FDD don't name, or has a `Mirror:` that is not a row of the map's Conventions to mirror |
| `GR-N` | Grounding | A node the map calls `new` with no recorded search, or with a search a grep contradicts, because the thing already exists |
| `DL-N` | Deliverables | Deliverables missing the repo's real test / type-check / lint / build commands; a command that exists in neither the scripts nor the CI; a command whose scope differs from what the repo's own runner checks (the hook's exclusions, lint of the changed lines) with no reason given; no frozen-lockfile install when a manifest changes |
| `RC-N` | Requirement consequence | A consequence of what the ticket asks that no SI handles: a derived value that can collide, a UNIQUE the new data can break, a race between two writers, a sequence that must be atomic, a partial failure that leaves state half-written |
| `VB-N` | Verification blocked | An acceptance criterion that cannot be checked with this ticket and its blockers alone (it needs a login, data or a screen another ticket delivers and this one is not blocked by); the resolution is that this ticket delivers a stub, a flag or an override for it, or that the missing ticket becomes a blocker |
| `PM-N` | Pre-mortem | A concrete failure scenario inside the ticket's scope that no SI handles, found by assuming the plan shipped exactly as written and failed (see below) |
| `AS-N` | Unmarked assumption | A decision in one of the `asking` skill's assumption classes (§6: a threshold, a failure behavior, a visibility rule) that the ticket, node map and FDD do not give, written into an SI with no `> Assumed:` marker, and that would change what the SI builds if it were different |

**`IC` against a rule holds even when the node map prescribes the departure.** A map that copies a sibling, or names a construct a rule forbids, has made no decision: the departure is cleared only by a `> Decided:` under the map's Open decisions that cites the rule's file and line. An SI that edits the ticket or the criteria file is `IC` too: the owner amends the ticket, and `$thasmorato-skills:tm-acceptance` marks the criteria. So is a step no agent can do (a login on a third party's dashboard, an SMS or identity prompt, a physical device) left without `Done by: owner`, or an owner step that names no evidence path.

**Every state the plan keeps is traced.** For each value an SI stores, compares or recomputes later, name the function that writes it and the one that reads it, with the signature the node map declares. A declared signature that cannot carry the value (a query that returns only the visible items cannot also hand back the state that remembers them) is `IC` between the SI and the map.

**`RC` reads the requirement for what it implies, not what it says.** A ticket that asks for a slug derived from the title implies two titles that make the same slug; one that adds a column under a UNIQUE implies the rows that already break it; one that decrements a balance implies two requests at once. A consequence an SI handles, by its actions or its tests, is not a finding: name the SI and drop it. A consequence outside what the ticket implies is scope.

**`VB` is checked against the dependency graph.** For each AC, ask what must already exist to observe it (a logged-in user, a record, a screen) and whether this ticket or a ticket in its `Blocked by` produces it. If neither does, the AC passes every test in this plan and still cannot be accepted.

**Proof comes from the repository** (with `GR`):
- every framework or library behavior a test depends on is grounded in the installed source or the version's docs, or in a recorded grep; a behavior taken from memory is `GR`;
- every fact about the repo's data a test depends on (a seed, a fixture, a row that exists) is grounded the same way;
- a file, script or symbol the plan cites as existing is `GR` when the repository does not have it;
- an existing test cited as covering a criterion counts only when the plan shows it failing without the change; otherwise it is `UT`;
- a "checked and clear" note that describes a mechanism able to defeat its own assertion (a mock that returns what the test expects, a retry that hides the failure) is `UT`;
- a resolution that prescribes a mock is checked against the project's mock rule (the testing guide, `docs/guidelines.md`) before it is suggested;
- a plan that builds one half of a round trip (the write and not the read, the request and not the response handling) and defers the other half with no ticket for it is `CV`.

For a plan with `type: bugfix`, also check that the ticket's Source is a diagnosis with `status: cause-found` (otherwise `IC`: the cause is not known, so the fix is a guess), that every level in the diagnosis's `levels` has its pinned and flipped tests in an SI, unless the level is in `seam_gaps` and the plan names it as a gap (a missing level is `UT`), that the final verification runs the diagnosis's `loop` command (`UT` when it does not), and that no SI modifies a flipped test (`IC`).

For a plan with `type: structural`, also check that no SI modifies an existing test and that no SI adds behavior: a structural plan that changes behavior is an `IC` against its own ticket type.

**`SZ` is a ceiling; `UZ` and `IV` are the floor.** An SI is too small when **either** test fails. The first is **observable behavior**: its own red step fails because something a caller can see is missing. That rules out "write the test", since a test is how an SI verifies behavior, not an SI. The second is **trace**: it owns at least one ticket AC. That rules out "change the value", unless an AC asks for it. The quickest place to look is the count. **A plan with more SIs than the ticket has ACs** is where over-splitting lives, so read those SIs first. A prefactoring SI adds no behavior by definition; for it, the tests become *existing tests stay green, and it names the AC it makes easy* (`enables AC-2`). One that enables nothing is refactoring for its own sake.

`DS`'s 3× is a starting value, recalibrated from real plans; record the ratio in the finding. `DS` runs only above `gear: small`: across 1 to 3 SIs a ratio says nothing. `SZ` does not fire on an SI that is one red-green-refactor cycle at one seam because the slicing chose to verify it with one check, however many ACs it closes.

**A slicing the owner decided is settled.** When the plan's `## Slicing` carries a `> Decided:` marker, `SZ` and `DS` do not raise an issue that would undo it: write what they would have said under `## Notes`, without an id, so the owner sees it and nothing is blocked. The other checks still apply in full: a merge that leaves an AC unowned (`CV`), untestable (`UT`) or off the node map (`DM`) is an issue whoever chose it. When a fix to another finding forces a new slicing, the plan goes back to the owner's slicing question; it is not re-sliced silently.

**`GR` is the only check in this suite that leaves the documents.** Run the map's searches yourself: take each node marked `new`, grep the terms it says it searched for, and see whether the repository agrees. A node that turns out to already exist is the highest-value finding this stage can produce, because everything below it was about to be built twice.

**`PM` is the one check that reads the plan from the outside.** Every other category asks whether the plan is well-formed; this one asks whether it would survive. Assume the plan was implemented exactly as written, shipped, and failed. Then name the failure: a concrete input, state or sequence (an empty list, a retry after a partial write, two requests at once, the row that is not there, the dependency that times out) that no SI's actions or tests handle. Keep it inside the ticket's scope: a scenario only matters if an AC, the FDD or the node map implies the system must survive it; one outside that is a new requirement, which is scope, not a finding. **At most 3 per run, ranked by consequence.** A pre-mortem asked for failures will always produce some, and past three it is inventing them. A scenario an SI already handles is not a finding; name the SI and drop it.

**`AS` is `GR`'s other half.** `GR` catches a fact nobody looked up: the repository had the answer. `AS` catches a decision nobody could have looked up: the repository never has that answer, and the plan filled one in as though it did. A `GR` is fixed by searching; an `AS` is fixed by marking it, so the user sees it at the gate. By this stage most assumptions should already have been caught upstream; the ones that reach a plan are usually small and local, so hold them to the ceiling hard.

**Before the verdict, read `references/skills/plan-validate/standards-pass.md`**: a lens with no stake in the plan reads it against the guides, rule by rule.

## Output
Write `.scratch/<feature-slug>/plans/<NN>-<slug>/validation.md`:

```markdown
---
kind: validation
plugin_version: 0.8.0
model: <the model id your harness reports for this session; `unknown` when it does not say>
harness: <claude-code | codex>
instructions: [<every value the project instructions already in your context ask this field to list, exactly as written; [] when none does; never open a file to find one>]
slug: <NN>-<slug>
plan_sha256: <shasum -a 256 of plan.md as validated; a plan edited afterwards no longer matches>
plan_revision: <the plan's revision as validated>
status: clean | dirty
open_issues: <count of open issues>
run: <1 on the first validation; +1 on every re-run>
fired: {<prefix>: <count>, ...}   # every id ever raised, open and resolved, by prefix, e.g. {IC: 2, SZ: 1}
---

# Validation: <NN> <Ticket title>

## Findings
### <ID>: <one-line headline>
- **Where:** <SI id or section>
- **Why it blocks:** <one or two sentences>
- **Suggested resolution:** <the smallest change that would clear it>

## Sources checked
| Source | Binds | Rule applied at |
|---|---|---|
| <the ticket's Exclusions · an ADR · a guide and its rules file, with the router row that sent you there> | <the SIs or interfaces it binds> | <file:line of the rule applied> |

## Validated state
<the table `node "references/scripts/validated-state.mjs" <plan.md> <the ticket> <the node map>` prints>

## Resolved
<issues cleared on a re-run, moved here with their ID>

## Notes
<what SZ or DS would have raised against an owner-decided slicing; information, not issues>
```

`status: clean` only when every finding is resolved **and** `## Sources checked` names, for every router row an SI's actions match, the rules file and the line applied; the router is never a row. Otherwise `status: dirty`.

**The verdict is for one version of the plan.** Compute `plan_sha256` (`shasum -a 256 plan.md`, or `sha256sum`) right before writing this file. An edit to the plan afterwards, by hand or by `$thasmorato-skills:tm-plan`, changes the hash, and `$thasmorato-skills:tm-implement` and `$thasmorato-skills:tm-flow` read a mismatch as no validation at all.

**When the gate corrects the plan in the same session** (the owner accepts a resolution and the plan is edited before this file is written), check the node map node behind the corrected SI in the same pass, and when an owner's `> Decided:` changes a value, rewrite the text around it in the plan too, not only the marker.

**Every id uses a prefix from the Checks table**, never a generic numbering (`PV-1`, `F-3`). The prefix is the finding's category, and `fired` is the per-project record of which mistakes this flow actually catches; a finding with no category is invisible to it. `fired` is cumulative: a re-run adds its new ids and never drops resolved ones.

## Gate
- **dirty** → tell the user exactly what to fix: *"validation.md has N open issues. Revise the plan (edit it or re-run $thasmorato-skills:tm-plan <slug>), then re-run $thasmorato-skills:tm-plan-validate <slug>."* Never auto-fix; never partially proceed.
  **The third `dirty` run stops the loop.** When `run` reaches 3 and the verdict is still `dirty`, say so at the top of the report and hand the decision to the owner as one structured choice: approve with the findings listed, amend what is upstream of the plan (the finding may come from the document it was derived from), or one more round, saying what changes this time. Agreement between models, or of one model with itself, does not prove the plan right: a round with nothing new repeats the last one.
- **clean** → when the plan's `revision` is above 1, it changed after the owner approved its slicing: first show the SIs as they stand now next to the ones approved (added, merged, split, moved), so the owner sees what will be built. Then: *"Plan is clean. Run $thasmorato-skills:tm-implement <slug> to build it SI by SI."* Starting `$thasmorato-skills:tm-implement` is the owner's call. Recommend `/new`, then `$thasmorato-skills:tm-implement <slug>`: the plan and its validation are on disk, and the conversation that designed and planned the ticket is dead weight to the build. Name both modes (`$thasmorato-skills:tm-implement <slug>` pauses after each SI, `$thasmorato-skills:tm-implement <slug> continuous` does not), say that either begins writing code, and stop.
