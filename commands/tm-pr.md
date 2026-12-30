---
name: tm-pr
description: 'Write a ticket''s pull request body from what the work left on disk: a summary drawn as the smallest view, before-and-after evidence, and the merge danger (one-way or two-way door, blast radius).'
argument-hint: "<ticket slug> [<fixed point; default: the one in the review file>] [unattended]"
disable-model-invocation: true
---

Read `${CLAUDE_PLUGIN_ROOT}/skills/pr/SKILL.md` and follow it for: $ARGUMENTS

With `unattended`, read `${CLAUDE_PLUGIN_ROOT}/skills/asking/unattended.md` before any gate.

> Call the Skill tool with `thasmorato-skills:asking` before you report or ask.

Preflight: the ticket's `progress.md` has `status: completed`, and a review file exists for it. A PR body written before the review cannot say what the review found; point at `/tm-review` and stop. If `/tm-tidy` has not run, say so and go on: it is optional. Then the skill's own Preflight.

Postflight: the path to `prs/<NN>-<slug>.md`, the door and the blast radius in one line, anything listed as not verified, and the skill's Postflight. Then ask whether to open the pull request, as a structured choice (gate `pr: open`); open it only on a yes. Once it is open, a standing answer for gate `pr: after-open` lists what the owner wants done next (the tracker's fields, the reviewer, following CI): do each one and report it.
