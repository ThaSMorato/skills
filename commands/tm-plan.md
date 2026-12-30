---
name: tm-plan
description: Break one ticket into a validated implementation plan, vertical SIs with tests, dependencies, and acceptance criteria.
argument-hint: "<ticket file/number, or the work to plan> [amend \"<the change>\"] [unattended]"
disable-model-invocation: true
---

Read `${CLAUDE_PLUGIN_ROOT}/skills/ticket-plan/SKILL.md` and follow it to turn this into an implementation plan: $ARGUMENTS

With `unattended`, read `${CLAUDE_PLUGIN_ROOT}/skills/asking/unattended.md` before any gate.

> Call the Skill tool with `thasmorato-skills:asking` before you report or ask.

**Re-entry:** `amend "<the change>"` amends the plan in place, as the skill does for a plan in execution.

**Preflight:** run `node "${CLAUDE_PLUGIN_ROOT}/scripts/blocker-state.mjs" <ticket file>`: a blocker that is not `merged` or `done` is said before slicing, with its state.

**Standing answers:** before a gate, read `${CLAUDE_PLUGIN_ROOT}/skills/asking/standing-answers.md`: what `docs/standing-answers.md` answers is applied and said, not asked.

**Postflight:** the report names one next command: a plan of one SI has one start, not one for the plan and another for its SI.
