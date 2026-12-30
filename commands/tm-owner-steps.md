---
name: tm-owner-steps
description: 'Walk the owner through the steps only a person can do (a dashboard login, a key shown once, a CI secret): one command they run in a terminal of their own, then a check that never reads what they pasted.'
argument-hint: "<NN-slug> SI-<n> | <an owner task of the decision map, or the setup to walk>"
disable-model-invocation: true
---

Read `${CLAUDE_PLUGIN_ROOT}/skills/owner-steps/SKILL.md` and follow it for: $ARGUMENTS

> Call the Skill tool with `thasmorato-skills:asking` before you report or ask.

Preflight: the argument names an SI of a plan, an owner task of the decision map, or a setup. An SI that the plan does not mark `Done by: owner` is not walked: say what the plan says and stop. With no argument, list the SIs marked `Done by: owner` that are not done and the open owner tasks of the map, and ask which.

Postflight: the walk's path, each step with its status and who vouched for it, what still waits, and the next command. A value is never part of the report.
