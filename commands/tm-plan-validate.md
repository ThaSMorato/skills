---
name: tm-plan-validate
description: Validate an implementation plan before coding (gaps, ambiguity, dependency cycles, untestable criteria) and emit a clean/dirty verdict that gates /tm-implement.
argument-hint: "<plan slug, e.g. 03-checkout> [unattended]"
disable-model-invocation: true
---

Read `${CLAUDE_PLUGIN_ROOT}/skills/plan-validate/SKILL.md` and follow it to validate the plan for: $ARGUMENTS

With `unattended`, read `${CLAUDE_PLUGIN_ROOT}/skills/asking/unattended.md` before any gate.

> Call the Skill tool with `thasmorato-skills:asking` before you report or ask.
