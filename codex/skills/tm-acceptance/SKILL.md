---
name: tm-acceptance
description: "Check every acceptance criterion and every part of the owner's request in the running software (by an agent that did not write the code: browser on the real controls, an HTTP request, a command, a measurement, a named test, or not verified with the reason) after the last change, and record it for $thasmorato-skills:tm-pr."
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

**Argument** (the text after the skill name): <ticket slug> [unattended]


Read `references/skills/acceptance/index.md` and follow it for: the text after the skill name

With `unattended`, read `references/skills/asking/unattended.md` before any gate.

> Read the `asking` skill (`references/skills/asking/index.md`) before you report or ask.

Preflight: the ticket's `progress.md` has `status: completed` and a review file exists for it. Run this after the review fixes and `$thasmorato-skills:tm-tidy`, because a later change to production code makes the record stale.

Postflight: one line per AC first, then the path to the acceptance file, the counts by verdict, the `capture only` verdicts, the means provided and whether each was put back, every failure and every item not verified (each quoted), the criteria absorbed into the feature's docs (each with the rule it became and its test) or still waiting on other tickets, and the next step: the command the hand-off prints for this ticket, with its arguments. `$thasmorato-skills:tm-walkthrough <slug> <fixed point>` comes before it only when the owner asks to be walked through the change.
