> Part of the `implement` skill (see `references/skills/implement/index.md`), read on a fresh run, before the first SI.

# A fresh run: before the first SI
- **Blockers:** run `node "references/scripts/blocker-state.mjs" <ticket file>`. A blocker that is not `merged` or `done` is said before the first SI, with its state; building on one `in review` means this branch stacks on its branch, and that is the owner's call.
- **What the owner allows here:** record in `progress.md` under `## Workspace` what this run may do beyond editing files (install packages, start a server or a container, run a migration, reach the network), as the owner said it or the guidelines state it. A test that needs a known state uses the seed and reset commands and the test accounts in `docs/guidelines.md`; when the router has none, ask once and say that `$thasmorato-skills:tm-guidelines` records them. Anything outside it is asked, once, when it comes up. In a linked worktree (`linked_worktree: true` from `blocker-state.mjs`), read `docs/parallel-sessions.md` and record this session's port, database and env file there too; when the page is missing, say that this session may collide with another and that `$thasmorato-skills:tm-guidelines` writes it.
- **Baseline:** before the first SI of a fresh run, call the `spawn_agent` tool with `agent_type = "tm-test-runner"`, passing the type check and the test commands the Deliverables name. Record every failure in `progress.md` under `## Baseline` and its count in `baseline_failures`: they were failing before this ticket touched anything. A baseline failure is not this run's to fix, does not spend an SI's attempts and is never blamed on an SI; on resume, the recorded baseline stands.

## Task list + progress file
Before the first SI, create one task per SI (in Dependency-Map order) so the user sees the whole plan. Then create `progress.md` (all SIs `pending`) with **every frontmatter field below filled from SI-1**, or, on resume, mark already-done SIs complete and leave `model`, `harness` and `effort` as the first run wrote them: they name who implemented the ticket, and a session that fixes findings is not its author. `$thasmorato-skills:tm-retro` sums these fields and never reads a count out of prose, so a field left out is a "not measured" cell in every retro: rewrite the frontmatter at every close-out (each SI, the final verification, and the close-out of `$thasmorato-skills:tm-review`'s fixes).

```markdown
---
kind: progress
plugin_version: 0.7.3
model: <the model id your harness reports for this session; `unknown` when it does not say>
harness: <claude-code | codex>
instructions: [<every value the project instructions already in your context ask this field to list, exactly as written; [] when none does; never open a file to find one>]
effort: <the effort level your harness reports for this session (`/effort`); `unknown` when it does not say>
codex_thread: <the Codex thread id, to resume with `codex resume`; omit when the harness is claude-code>
slug: <NN>-<slug>
status: in_progress | completed
sis_done: <X>
sis_total: <Y>
escalations: <count, see step 5 and Final verification>
unverified: <count, see Final verification>
failed_deliverables: <count of Deliverables commands that failed on their first run in Final verification, fixed or not>
baseline_failures: <count of failures recorded under Baseline, before the first SI>
---

# Progress: <NN> <Ticket title>

## Workspace
- <what the owner allows this run beyond editing files: install, server, container, migration, network>

## Baseline
- <each failure before the first SI: the test or `file:line`, one line; or `none`>

## Open prerequisites
- <what this run needs and does not have yet (a tracker id, a server, a validation still `dirty`) and what it blocks; repeated in every report until resolved; or `none`>

### SI-N: <name>
- **Status:** done | pending | escalated
- **Tests:** <result, or "no tests">
- **Deviation:** <a small adaptation the plan did not spell out: a name, a path, a compatible type; `none` when there was none>
- **Mutation:** <per new case: the file, the text broken, `killed`, the log; `none (structural)` for a structural SI>
- **Notes:** <out-of-scope observations, or "none">
- **Evidence:** <only on an SI `Done by: owner`, written by the owner: the path of what the step left>

## Learned
- SI-N: <one line: a fact about this codebase that the next SI would otherwise rediscover>

## Not verified
- <written at Final verification>
```

**Keep this frontmatter exactly as shown**, integers included (`unverified` starts at `0`). `$thasmorato-skills:tm-flow` reads `sis_done`/`sis_total` to place the ticket in its matrix, and `$thasmorato-skills:tm-retro` sums them across an epic; a count written into the body, under another key, or as `5/5` is a count neither of them can read.
