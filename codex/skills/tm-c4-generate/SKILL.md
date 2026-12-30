---
name: tm-c4-generate
description: "Generate C4 diagrams (PlantUML); C1/C2 from the HLD, the system C3 from the component map, C3/C4 per feature from the FDD."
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
> is not `0.8.0`, stop and tell the owner to run `$thasmorato-skills:tm-setup`, then this stage again.
> Plugin subagents carry the `tm-` prefix: their `agent_type` is `tm-` followed by the agent's name.

**Argument** (the text after the skill name): (optional) feature name for the feature-level diagrams; omit for the system levels


Call the `spawn_agent` tool with `agent_type = "tm-c4-generator"` to generate C4 PlantUML diagrams: the system's into `docs/architecture/c4/`, a feature's into `docs/features/<feature>/diagrams/`:

- **System levels** from `docs/architecture/hld.md` (C1, C2) and `docs/architecture/components.md` (C3).
- **Feature levels** for the text after the skill name from `docs/features/<feature>/fdd.md` (C3, and C4 where code-level detail exists).

If neither the HLD nor an FDD exists, tell the user to run `$thasmorato-skills:tm-hld` or `$thasmorato-skills:tm-fdd` first. If the HLD exists but `docs/architecture/components.md` does not, note that the system C3 will be skipped and that `$thasmorato-skills:tm-components` produces its source.

After the agent returns, show which C4 levels were generated and which were skipped (with the reason), and the output paths.
