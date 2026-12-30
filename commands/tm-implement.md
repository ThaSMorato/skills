---
name: tm-implement
description: Execute a validated plan one SI at a time, test-first (red → green → refactor), run the SI's tests, then STOP before the next SI.
argument-hint: "<plan slug> [continuous] [unattended]"
disable-model-invocation: true
---

Read `${CLAUDE_PLUGIN_ROOT}/skills/implement/SKILL.md` and follow it to build the plan: $ARGUMENTS

With `unattended`, read `${CLAUDE_PLUGIN_ROOT}/skills/asking/unattended.md` before any gate.

> Call the Skill tool with `thasmorato-skills:asking` before you report or ask.
