---
name: tm-design
description: "Build and persist the node map for one ticket (deep modules behind small interfaces at clean seams) before planning or coding."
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

**Argument** (the text after the skill name): <ticket file/number, or the work to design>


Read `references/skills/ticket-design/index.md` and follow it to build the node map for: the text after the skill name

> Read the `asking` skill (`references/skills/asking/index.md`) before you report or ask.

## Preflight
- Resolve the ticket under `.scratch/<feature-slug>/issues/`. If there is none and the user pointed at no other work, stop and tell them to run `$thasmorato-skills:tm-tickets <feature>` first.
- Run `node "references/scripts/blocker-state.mjs" <ticket file>` and report each blocker's state from what it prints, per the `asking` skill (§7). A blocker that is not `merged` or `done` is said before the map is built: a design can be drawn against a blocker's planned interface, but that is the owner's call.
- If a node map already exists at `.scratch/<feature-slug>/design/<NN>-<slug>.md`, read it and ask whether to revise it or proceed to `$thasmorato-skills:tm-plan`; silently regenerating it discards decisions the user already confirmed.

## Postflight
After the map is written, show (**grounding first**):

- **How the repo already does this**: the analogues and conventions `pattern-scout` found, and where the new code gets wired in.
- **What already exists** that this ticket can reuse, with paths, and **what the map claims is new**, with the search that justifies each claim. This is the part the human gate should actually read: everything upstream of here is one document derived from another, and this is the first time the repository got a vote.
- If the search shrank the work, say so and offer to amend the ticket before planning.
- **The skeleton of the main artifact** this ticket builds: the endpoint's signature and response, the component's structure, the schema, the job's entry point. One look at the shape is the fastest way for the owner to catch a wrong design.
- Then the nodes with their interfaces, the seams, any **new dependency edge** and whether the boundary contract allows it, the AC-to-node coverage table, and anything left open.

Then tell the user to run `$thasmorato-skills:tm-plan <ticket>`.

This is a gate. The map is where a wrong interface is cheap to fix; after `$thasmorato-skills:tm-plan` it is a re-plan, and after `$thasmorato-skills:tm-implement` it is a rewrite, and a hypothesis that survives this gate gets elaborated by every stage below, because they all check consistency and a wrong-but-consistent map is perfectly consistent.
