---
name: tm-steering-validate
description: Check that the instructions an agent follows in this repo agree with each other (CLAUDE.md and AGENTS.md at every level and as pairs, the global pair included, path-scoped rules, stack and testing guides, the guidelines router) and give a clean/dirty verdict. With `prune`, propose which rules of the guides to cut.
argument-hint: "(none): the whole repo | prune: also propose which rules of the guides to cut"
disable-model-invocation: true
---

Read `${CLAUDE_PLUGIN_ROOT}/skills/steering-validate/SKILL.md` and follow it for: $ARGUMENTS

> Call the Skill tool with `thasmorato-skills:asking` before you report or ask.

Preflight: Node is available (`node --version`): the inventory is a script. With no steering file at all, say so and stop: there is nothing to compare, and `/tm-guidelines` writes the first ones.

Postflight: the path to `docs/validation/steering.md`, the verdict, the findings by category with both sides quoted, the `PL` divergences apart, and which stage owns each fix. With `prune`, the count of proposals by reason.
