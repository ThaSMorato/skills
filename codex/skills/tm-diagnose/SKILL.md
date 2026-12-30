---
name: tm-diagnose
description: "Find the cause of a bug by evidence (reproduce, three hypotheses of different kinds, evidence for and against, one discriminating probe at a time) and pin it with tests before anything is fixed."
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

**Argument** (the text after the skill name): <the symptom: a failing test, an error, a bug report, or a ticket> [unattended]


Read `references/skills/diagnose/index.md` and follow it for: the text after the skill name

With `unattended`, read `references/skills/asking/unattended.md` before any gate.

> Read the `asking` skill (`references/skills/asking/index.md`) before you report or ask.

Preflight: there is a symptom to start from, concrete enough to try to reproduce: a failing test, an error with its text, a bug report with steps, or a ticket. If there is only "it's broken", ask for the one thing that lets you reproduce it (where, doing what, seeing what).

Report as you go: the loop command and its red output once it exists (redacted), the ranked hypotheses before the first probe, and at each probe which hypotheses are alive, what it could tell apart, and what it showed. Ask the owner only for what the repository cannot answer: the expected behavior when the spec is silent, access to an environment, the data that triggered it.

Postflight:
- **Cause found:** the cause at `file:line`, the loop command, the pinned and flipped tests per level, each seam gap as an architecture finding, and the next step. The fix re-runs the loop against the original scenario, and its commit or PR message names the hypothesis that held. For a fix whose shape is now obvious, fix it test-first with the `tdd` skill (Direct gear). Otherwise write a ticket with `Type: bugfix` whose Source is this diagnosis, and take it through `$thasmorato-skills:tm-design` → `$thasmorato-skills:tm-plan` in the Small gear.
- **Unresolved or no loop:** the critical unknown and the probe, access or artifact that would settle it. A best guess is reported as a hypothesis, with its evidence, and the cause stays `unknown`.
