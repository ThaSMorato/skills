---
name: tm-plan
description: Break one ticket into a validated implementation plan, vertical SIs with tests, dependencies, and acceptance criteria.
argument-hint: "<ticket file/number, or the work to plan> [amend \"<the change>\"]"
disable-model-invocation: true
---

Read `${CLAUDE_PLUGIN_ROOT}/skills/ticket-plan/SKILL.md` and follow it to turn this into an implementation plan: $ARGUMENTS

**Re-entry:** `amend "<the change>"` amends the plan in place, as the skill does for a plan in execution.

**Preflight:** run `node "${CLAUDE_PLUGIN_ROOT}/scripts/blocker-state.mjs" <ticket file>`: a blocker that is not `merged` or `done` is said before slicing, with its state.

**Postflight:** the report names one next command: a plan of one SI has one start, not one for the plan and another for its SI.
