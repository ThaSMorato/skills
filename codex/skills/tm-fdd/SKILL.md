---
name: tm-fdd
description: "Write a Feature Design Doc for one feature, from the HLD (docs/architecture/hld.md)."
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

**Argument** (the text after the skill name): <feature name or slug> [effort slug]


Call the `spawn_agent` tool with `agent_type = "tm-fdd-writer"` to write or amend the Feature Design Doc, `docs/features/<feature-slug>/fdd.md`, with the feature's `README.md`, and to write this effort's acceptance criteria for it, `.scratch/<effort>/criteria/<feature-slug>.md`, for: the text after the skill name

The FDD is living: an existing one is amended, never rewritten, and it carries no acceptance criteria. The effort is the slug `$thasmorato-skills:tm-interview` gave this work: take it from the argument, or use the only `.scratch/*/decomposition.md` that lists this feature; with more than one and no argument, ask which. Pass the agent both.

> Read the `asking` skill (`references/skills/asking/index.md`) before you report or ask.

Before writing, read `references/skills/doc-validate/reentry.md`: a verdict may be waiting.

If no feature was given, ask which feature to spec. If `docs/architecture/hld.md` doesn't exist, tell the user to run `$thasmorato-skills:tm-hld` first instead of delegating.

After the agent returns, show a short summary: the public contracts, the chosen test seams, the criteria and what each refines, the legacy FDDs folded in (each for the owner to delete or keep), and any `> Needs Input` markers (these block approval) and every `> Assumed:` marker, grouped, for the user to confirm or correct. Don't edit the FDD yourself; if changes are needed, re-run the agent with the correction. The one edit you make directly is rewriting a confirmed `> Assumed:` as `> Decided:` (the `asking` skill §5).

**Decisions the amendment changed**: when the agent's return lists any, Read `references/skills/doc-validate/changed-decisions.md` and follow its hand-off.
