---
name: tm-pr
description: "Write a ticket's pull request body from what the work left on disk: a summary drawn as the smallest view, before-and-after evidence, and the merge danger (one-way or two-way door, blast radius)."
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

**Argument** (the text after the skill name): <ticket slug> [<fixed point; default: the one in the review file>] [unattended]


Read `references/skills/pr/index.md` and follow it for: the text after the skill name

With `unattended`, read `references/skills/asking/unattended.md` before any gate.

> Read the `asking` skill (`references/skills/asking/index.md`) before you report or ask.

Preflight: the ticket's `progress.md` has `status: completed`, and a review file exists for it. A PR body written before the review cannot say what the review found; point at `$thasmorato-skills:tm-review` and stop. If `$thasmorato-skills:tm-tidy` has not run, say so and go on: it is optional. Then the skill's own Preflight.

Postflight: the path to `prs/<NN>-<slug>.md`, the door and the blast radius in one line, anything listed as not verified, and the skill's Postflight. Then ask whether to open the pull request, as a structured choice (gate `pr: open`); open it only on a yes. Once it is open, a standing answer for gate `pr: after-open` lists what the owner wants done next (the tracker's fields, the reviewer, following CI): do each one and report it.
