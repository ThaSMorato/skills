# Command Anatomy

> How to write a slash command. A command is a **user entrypoint**: a prompt fired by `/name`, run in the **main context**. When to use command × skill × agent: see [`plugin-anatomy.md`](./plugin-anatomy.md#choosing-skill--command--agent-by-role).

## What lives in `commands/`

**User entrypoints**: thin by design: a command orchestrates, delegates heavy generation to agents, composes skills, and makes sure the inputs are on disk before handing off to an isolated context.

Each stage command carries a **preflight** (does the input exist? if not, name the command that produces it) and a **postflight** (what came out, what needs attention, what to run next). That pair is what makes stages composable outside `/tm-flow`.

**A stage ends at its postflight and stops.** It names the next command for the user to type; it never runs it, never re-runs itself until a check passes, and never asks an agent to run the next one. A dirty verdict is a report, not a trigger. **The next command is a line to type, never an option.** A structured question is for a decision the owner makes; starting a stage is not one, so the postflight ends with the command written out, arguments included, and who runs it, after `/clear` ("you run: `/clear`, then `/tm-plan-validate 03-checkout`"), not with a choice whose answer would make the agent run it. `/clear` comes first because every stage reads its input from disk: the conversation that produced it is re-sent on every call of the next stage and gives it nothing (the `asking` skill). The exception is a stage continuing itself, the next SI of `/tm-implement`, which names `/compact`. When the owner's last turn is a command typed as plain text that did not load, say in one line to send it again with the `/` first. A stage that authors something never runs the stage that verifies it: `/tm-tickets`, `/tm-fdd` and `/tm-plan` name their validator and stop. Text alone did not hold this (an agent ran `/tm-plan` and `/tm-plan-validate` in a loop until the plan passed), so it is also enforced: every command carries `disable-model-invocation: true`, and `scripts/skill-invocation.test.mjs` fails on a sentence that runs a stage instead of naming it for the user.

`/tm-flow` is the coordinator. It reads state from the artifacts on disk rather than from a status file, so every other command runs standalone and none of them owes `/tm-flow` an update. It proposes the next stage; it never runs one.

**Every `.md` in this directory becomes a command.** There is no ignore convention, so a stray file ships as a real `/name` entry, and under a host that treats commands as description-matched skills, it competes for auto-invocation with a description that describes nothing. Prose about the directory belongs here in `docs/`, not beside the commands.

## Format

```markdown
---
name: tm-<name>                                             # required, the file name: without it `/tm-<name> <args>` pasted with its arguments answers "Unknown command" (`scripts/command-names.test.mjs`)
description: <what the command does (shown in the /command list)>
argument-hint: "<e.g. [feature], or (none), runs once>"   # optional, always quoted
allowed-tools: Read, Edit, Bash(git*)                       # optional (restricts)
model: sonnet                                               # optional
disable-model-invocation: true                              # required: only the user starts a stage
---

File: `commands/tm-<name>.md`. The `tm-` prefix is required (`scripts/command-names.test.mjs`): Claude Code ships plan, review and pr commands of its own, other plugins ship implement and retro, and a bare name can be taken by any of them. The stage skill behind it keeps the bare name.

<the prompt; use $ARGUMENTS, $1, $2 for the user's arguments>
<a stage skill is read, not called: Read `${CLAUDE_PLUGIN_ROOT}/skills/<name>/SKILL.md` and follow it>
```

File: `commands/<name>.md`. Auto-discovered (no need to list it in `plugin.json`).

**The frontmatter is strict YAML.** Hosts differ in how forgiving their parser is, so a file that loads fine in one silently fails to load in another, and a command that fails to parse is simply absent, with no error at the point of use. Two plain-scalar traps, both of which look like ordinary prose:

- A **colon followed by a space** inside an unquoted value, `(default: current directory)`, reads as a nested mapping and aborts the parse.
- A value that **starts with `[` or `{`**, `[feature or project name]`, parses as a list, not a string, so the field is rejected as the wrong type.

Quote `argument-hint` always; it is the field that attracts both. Quote `description` whenever it holds a colon followed by a space, which a summary with a colon usually does. Use single quotes when the text itself contains double quotes. `scripts/frontmatter.test.mjs` fails on every one of these, across skills, commands and agents.

## Golden rules

1. **Thin.** A command is an entrypoint, not the implementation. It orchestrates and **delegates the heavy work to agents** (isolated context, parallelizable). E.g. `/tm-adr-generate` fires the `adr-generator` agent.
2. **Deterministic entry.** It's an explicit user trigger: name it after the action (`/tm-prd`, `/tm-interview`). Use `argument-hint` to make the input clear.
3. **Runs in main → can be interactive.** Unlike an agent, a command sees the conversation and talks to the user. Good for HITL flows that also need a named trigger.
4. **Composes skills.** A command loads skills instead of rewriting their logic (e.g. `/tm-interview` runs `interview` + `domain-model`), and names the tool that loads them: "Call the Skill tool with `interview` for: $ARGUMENTS", and "Call the Agent tool with `prd-writer`" for an agent (see the skill anatomy, rule 3).
5. **Handoff via files.** If it delegates to an agent (isolated context), the command ensures the **inputs are on disk** (brief, template) and points the agent at them.
6. **Preflight and postflight.** On the way in, check the inputs exist, and when one is missing, name the command that produces it, so the failure teaches the user the chain. On the way out, summarize what was produced, what needs their attention, and what to run next. That pair is what makes a stage usable on its own, outside `/tm-flow`.

## Checklist
- [ ] `description` clear (shows in the command menu).
- [ ] `argument-hint` if it takes an argument.
- [ ] Thin: delegates heavy generation to agents.
- [ ] Reuses existing skills.
- [ ] Preflight names the command that produces a missing input; postflight names the next step.
- [ ] `allowed-tools` restricted to what's needed (if applicable).
- [ ] The edit's fan-out is done in the same commit (the `codex/` rebuild, `npm test`, the changelog line): `AGENTS.md`, *Editing the text of a stage*.

## Red flags
- A command that implements all the logic inline → extract to a skill/agent.
- Heavy/parallelizable work running in main → move it to an agent.
