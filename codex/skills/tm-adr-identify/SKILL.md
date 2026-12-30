---
name: tm-adr-identify
description: "Sweep the design docs (HLD/FDD/boundaries) for architectural decisions that merit an ADR, proposing Potential ADRs."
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

**Argument** (the text after the skill name): (optional) modules/paths to focus on, --brownfield to analyze the codebase and git history, or --review to read the accepted ADRs against the bar and the code


Call the `spawn_agent` tool with `agent_type = "tm-adr-analyzer"` to sweep the design docs for ADR-worthy decisions and write Potential ADRs under `docs/adr/potential/`. Focus: the text after the skill name

If neither `docs/architecture/hld.md` nor `docs/features/*/fdd.md` exists (and this isn't a `--brownfield` run), tell the user to run `$thasmorato-skills:tm-hld` or `$thasmorato-skills:tm-fdd` first.

After the agent returns, show a short summary: the Potential ADRs found (each with what cleared the bar), which came from re-examining the brief's recorded decisions, and any `> Needs Input`.

Then ask the user which to formalize with `$thasmorato-skills:tm-adr-generate`. For the ones they reject, set `state: rejected` in the Potential's frontmatter with a one-line reason: a rejection that is not recorded gets re-proposed on the next sweep, and the sweep stops being trusted.

## With `--review`
The agent reads every accepted ADR against the bar and against the code, and writes `docs/validation/adr-review.md` (`references/skills/domain-model/adr-review.md`). No ADR file is touched by it.

After it returns, show the table, then ask one structured choice per row that is not `keep`: accept the proposal, decline it (with the reason), or decide later. On **accept**:

- `leaves`: set `status: deprecated` and `moved-to` (the document and the anchor the content goes to) in the ADR's frontmatter. The content itself is written by the stage the row names, with the ADR as its source: that stage is the next command.
- `split`: the ADR is amended through `$thasmorato-skills:tm-adr-propose`, in the owner's words for what stays; the rule that leaves goes as in `leaves`.
- `drifted`: set `status: superseded` with `superseded-by`, or `status: deprecated`, and add the evidence under the ADR's last section.

Record every answer in the row's **Owner** cell. Then `$thasmorato-skills:tm-adr-link` repairs the graph. Close on the next command, per the hand-off: the first stage an accepted row names.
