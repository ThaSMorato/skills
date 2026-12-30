---
name: tm-review
description: Review the diff since a fixed point across narrow lenses in parallel (quality, tests, security, spec, standards, architecture, data, docs, and UI when the diff touches it), then synthesize, and verify every finding against the code before you decide.
argument-hint: "[<ticket slug>] [<fixed point: commit/branch/tag; default: the last review's, or the base>] [--worktree <manifest>] [--second-opinion] [unattended]"
disable-model-invocation: true
---

Read `${CLAUDE_PLUGIN_ROOT}/skills/change-review/SKILL.md` and follow it to review the diff between `HEAD` and the fixed point: $ARGUMENTS

With `unattended`, read `${CLAUDE_PLUGIN_ROOT}/skills/asking/unattended.md` before any gate.

> Call the Skill tool with `thasmorato-skills:asking` before you report or ask.
