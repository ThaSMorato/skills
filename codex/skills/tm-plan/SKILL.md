---
name: tm-plan
description: "Break one ticket into a validated implementation plan, vertical SIs with tests, dependencies, and acceptance criteria."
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
> is not `0.8.1`, stop and tell the owner to run `$thasmorato-skills:tm-setup`, then this stage again.
> Plugin subagents carry the `tm-` prefix: their `agent_type` is `tm-` followed by the agent's name.

**Argument** (the text after the skill name): <ticket file/number, or the work to plan> [amend "<the change>"] [unattended]


Read `references/skills/ticket-plan/index.md` and follow it to turn this into an implementation plan: the text after the skill name

With `unattended`, read `references/skills/asking/unattended.md` before any gate.

> Read the `asking` skill (`references/skills/asking/index.md`) before you report or ask.

**Re-entry:** `amend "<the change>"` amends the plan in place, as the skill does for a plan in execution.

**Preflight:** run `node "references/scripts/blocker-state.mjs" <ticket file>`: a blocker that is not `merged` or `done` is said before slicing, with its state.

**Standing answers:** before a gate, read `references/skills/asking/standing-answers.md`: what `docs/standing-answers.md` answers is applied and said, not asked.

**Postflight:** the report names one next command: a plan of one SI has one start, not one for the plan and another for its SI.
