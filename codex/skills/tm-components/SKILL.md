---
name: tm-components
description: "Build the system component map from the HLD, the named parts every FDD maps its feature onto (the system-level C3)."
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

**Argument** (the text after the skill name): (none): runs once per system; re-run when the HLD changes or $thasmorato-skills:tm-reconcile reports drift


Call the `spawn_agent` tool with `agent_type = "tm-component-mapper"` to write `docs/architecture/components.md` from `docs/architecture/hld.md`.

> Read the `asking` skill (`references/skills/asking/index.md`) before you report or ask.

Before writing, read `references/skills/doc-validate/reentry.md`: a verdict may be waiting.

This is the step that closes a real gap in the chain: the HLD is **required** to list components, and until now nothing turned that list into a shared map, so each FDD invented its own carve-up and nobody owned the cross-feature picture.

If `docs/architecture/hld.md` doesn't exist, tell the user to run `$thasmorato-skills:tm-hld` first instead of delegating.

After the agent returns, show: the component inventory, which are policy and which are detail, any gaps or overlaps the owns/does-not-own pass surfaced, and, in brownfield, the metrics table, any dependency cycles, and where the code's structure diverges from the HLD's. On a re-run, show what was amended and what moved to `Retired`, with the reconcile item behind each.

**Decisions the amendment changed**: when the agent's return lists any, Read `references/skills/doc-validate/changed-decisions.md` and follow its hand-off.

**GATE (strong).** The user approves the map before any FDD is written: every feature spec below depends on these names, and renaming a component afterwards means touching every FDD that used it. On approval, set `status: approved` in the file's frontmatter.

Then suggest `$thasmorato-skills:tm-c4-generate` for the system C3 diagram, and `$thasmorato-skills:tm-decompose` to cut the product into epics and features along these boundaries.
