---
name: tm-owner-steps
description: "Walk the owner through the steps only a person can do (a dashboard login, a key shown once, a CI secret): one command they run in a terminal of their own, then a check that never reads what they pasted."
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

**Argument** (the text after the skill name): <NN-slug> SI-<n> | <an owner task of the decision map, or the setup to walk>


Read `references/skills/owner-steps/index.md` and follow it for: the text after the skill name

> Read the `asking` skill (`references/skills/asking/index.md`) before you report or ask.

Preflight: the argument names an SI of a plan, an owner task of the decision map, or a setup. An SI that the plan does not mark `Done by: owner` is not walked: say what the plan says and stop. With no argument, list the SIs marked `Done by: owner` that are not done and the open owner tasks of the map, and ask which.

Postflight: the walk's path, each step with its status and who vouched for it, what still waits, and the next command. A value is never part of the report.
