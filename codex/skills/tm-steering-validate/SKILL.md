---
name: tm-steering-validate
description: "Check that the instructions an agent follows in this repo agree with each other (CLAUDE.md and AGENTS.md at every level and as pairs, the global pair included, path-scoped rules, stack and testing guides, the guidelines router) and give a clean/dirty verdict. With `prune`, propose which rules of the guides to cut."
---

> **Codex.** Paths that start with `references/` are inside this skill's folder (the folder of this `SKILL.md`);
> in a shell command, write them as absolute paths. A stage named `$thasmorato-skills:tm-<name>` is another entry
> of this plugin: tell the owner to run it, never run it yourself.
>
> A command or an agent that takes time is waited on **once**: give `exec_command` or `write_stdin` the longest
> `yield_time_ms` the command could need (a test suite takes minutes: ask for them, never for one second), and call
> `wait_agent` once for an agent. When a wait returns before the command ends, wait again with the same long value:
> a second long wait, never a run of short polls.
> Every poll re-sends this whole conversation and learns nothing. Send a progress `send_message` when a step
> finishes, not while it runs.
>
> Read **one document per command**, and never ask for less output than the default. A list of sources in a stage is
> read one at a time, never in a single `cat`. When a result says `truncated output`, its middle was cut: read the
> missing lines by range (`sed -n '<from>,<to>p' <file>`) before acting on the document.

> **Codex setup.** This stage spawns plugin subagents. Before anything else, read
> `~/.codex/thasmorato-skills.json` (or `$CODEX_HOME/thasmorato-skills.json`). If it is missing or its `version`
> is not `0.7.3`, stop and tell the owner to run `$thasmorato-skills:tm-setup`, then this stage again.
> Plugin subagents carry the `tm-` prefix: their `agent_type` is `tm-` followed by the agent's name.

**Argument** (the text after the skill name): (none): the whole repo | prune: also propose which rules of the guides to cut


Read `references/skills/steering-validate/index.md` and follow it for: the text after the skill name

> Read the `asking` skill (`references/skills/asking/index.md`) before you report or ask.

Preflight: Node is available (`node --version`): the inventory is a script. With no steering file at all, say so and stop: there is nothing to compare, and `$thasmorato-skills:tm-guidelines` writes the first ones.

Postflight: the path to `docs/validation/steering.md`, the verdict, the findings by category with both sides quoted, the `PL` divergences apart, and which stage owns each fix. With `prune`, the count of proposals by reason.
