> Part of the `retro` skill (see `<plugin root>/agent-references/skills/retro/index.md`). Read by `$thasmorato-skills:tm-session-analyze` when its argument is a ticket.

# The sessions of one ticket
A ticket crosses several sessions: each stage ends on `/new`, and the harness that plans is often not the one that implements. What repeats between those sessions is what no single one shows.

## 1. Extract every session
```
node "<plugin root>/agent-references/scripts/session-extract.mjs" --harness codex --ticket <NN-slug | feature/NN-slug>
```

It finds every session in which a stage was invoked on the ticket, in Claude Code and in Codex, in this folder and in any worktree whose path names the repository, a removed one included. Each is extracted into `.scratch/session-analyze/<session-id>/`, and the JSON it prints lists them under `sessions`, oldest first, each with its `harness`.

A stage invoked without the slug (by the ticket's number, or by a sentence) is not found: read such a session by its id, with `--session`.

## 2. Fan out over the whole set
Call the `spawn_agent` tool with `agent_type = "tm-session-segment-analyst"` for **every** segment of **every** session **at once** (at most 6 running together; wait for every one), each with its segment's path and its own session's index path.

## 3. Synthesize
As the command's step 3 and its parts, with one rank above the others: **a finding whose owner turns appear in two or more sessions is the strongest**, above one repeated between the segments of a session. The owner said it, the session ended, and the next one started without it.

## 4. Write one report
`docs/meta-retro/<YYYY-MM-DD>-<NN-slug>.md`, from the same template: `session` lists every session id read, and the Cost by stage tables are added up stage by stage. Record it as the command's step 4 says, and stop there.
