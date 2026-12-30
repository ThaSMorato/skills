# thasmorato-skills

## Editing the text of a stage

An edit under `skills/`, `commands/`, `agents/`, `templates/` or `adapters/`, or to a script one of them cites, carries three more changes in the same commit:

1. `node scripts/build-codex.mjs` rewrites `codex/`, the Codex package generated from that source. Never edit `codex/` by hand.
2. `npm test` is green. It fails on a stale `codex/`, and the pre-commit hook runs it.
3. The wave's entry in `CHANGELOG.md` gains a line.

## The size ceiling

A stage document that grew fails `npm test`. A change that enlarges a document listed in `scripts/doc-ceiling.json` cuts another passage of it, or raises its number in the same diff and writes why under that number in `scripts/list-raises.json`, where the review sees it. Every other change to that list lowers a number or removes an entry, and no entry lifts the 40,000-byte limit (`scripts/doc-ceiling.mjs`).

`npm test` compares both lists of exceptions with the base branch (`scripts/list-ratchet.mjs`): a number higher than there, or an entry the base does not have, fails without a reason written for that very number.

## A line written twice

A line of 120 bytes or more written in two documents of `skills/`, `commands/`, `agents/` or `templates/` fails `npm test` (`scripts/copied-lines.mjs`): keep it in one and point at it from the others. `scripts/copied-lines.json` lists the lines copied on purpose, with how many documents hold each. A change that copies a listed line into one more document raises its number in the same diff, with its reason in `scripts/list-raises.json` as for the size ceiling. Every other change to that list lowers a number or removes an entry.

## Testing a stage's text

A test that reads a stage's text is a contract pin or a writing rule, never a phrase pin. `docs/anatomy/test-anatomy.md` tells the three apart: read it before writing or deleting one.

## The changelog and the version

A wave's entry is a `### Wave <id>: <title>` section under the first heading of `CHANGELOG.md`, `## <next version> (in progress)`. `.claude-plugin/plugin.json` keeps the last released version: only the release wave raises it, and drops `(in progress)` from that heading.

## Writing a skill, a command or an agent

- Follow its anatomy: `docs/anatomy/skill-anatomy.md`, `docs/anatomy/command-anatomy.md` or `docs/anatomy/agent-anatomy.md`. `docs/anatomy/plugin-anatomy.md` says which of the three a capability is.
- A skill is an actionable process: steps the agent runs, each ending on something checkable. Vague advice is not a skill.
- Before writing in a skill what another skill already says, point at that skill: skill anatomy, golden rule 3.

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<effort>/`, which git ignores. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage roles, each label equal to its name, recorded on the `Status:` line of a ticket. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and one ADR folder at the repo root, created only when first needed. See `docs/agents/domain.md`.
