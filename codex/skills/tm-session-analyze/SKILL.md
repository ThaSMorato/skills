---
name: tm-session-analyze
description: "Read a whole working session (every compaction segment) and report where the owner had to correct, reject or repeat something and what in the environment got in the way, each tagged with the level it would change (the plugin's flow, this repo's skills, or its code), with the repeats across segments first."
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
> is not `0.7.3`, stop and tell the owner to run `$thasmorato-skills:tm-setup`, then this stage again.
> Plugin subagents carry the `tm-` prefix: their `agent_type` is `tm-` followed by the agent's name.

**Argument** (the text after the skill name): (optional) session id, default: the most recent session of this directory


Analyze the working session: the text after the skill name

> Read the `asking` skill (`references/skills/asking/index.md`) before you report or ask.

`$thasmorato-skills:tm-retro` reads what the work left on disk. This reads what only the conversation holds: the owner correcting a proposal, rejecting a question, asking for the same thing twice. `/compact` shrinks the context window but deletes nothing from the transcript, so the whole session, every segment, is still there to read. `/new` is different: it starts a new session with a transcript of its own, so a flow whose stages each ended on `/new` is one session per stage, and each run of this command reads one of them.

## 1. Extract
Check that Node is available (`node --version`). If it is not, say so and stop: the extractor needs it, and a 200 MB transcript cannot be filtered by reading it.

Run:

```
node "references/scripts/session-extract.mjs" --harness codex [--session <id>]
```

With no id it takes the most recent session of the current directory that did any work: one that only ran this command, which is the session you are in after `/new`, is passed over. An earlier one is named by its id, the file name of its transcript. It writes `.scratch/session-analyze/<session-id>/`, with one `seg-NN.md` per compaction segment and an `index.md`, and prints a JSON summary. It keeps what the owner said, answered and rejected (a message sent mid-turn included, as a `queued` turn), the slash commands they ran (with their arguments), and the options each structured question offered, plus the assistant's text and the tools it called: each one's name, the program a `Bash` call ran (`Bash(npm test)`), and for each result whether it failed and how many characters came back. It drops file snapshots, the content of tool results and every other argument (where file contents and secrets live), thinking, subagent turns and the compaction summaries. In Codex the extractor reads the Codex rollout instead (`--harness codex`) and keeps the same, except denied approvals, answers to structured questions and the outcome of each tool call, which a rollout does not record in a form it can rely on yet: say so in the report when the session ran in Codex. A Codex wrapper is named with the tools it called inside (`exec(exec_command, apply_patch)`), or `exec(opaque)` when they cannot be named safely.

The index also carries a **Cost by stage** table, computed from the turns: per stage (from the owner's invocation to the next) and per ticket, a row being named `tm-implement 02-export` when the invocation gave the ticket's slug, the active minutes (a pause over 30 minutes is idle, kept apart), the tool calls, how many of them failed (a non-zero exit counts, so a `grep` that found nothing is in the count) and how many characters their results brought back, the invocations, the answers outside the options offered (`Other`), the questions rejected to clarify, and the answers that overruled a `(Recommended)` option. In Codex the failed calls, the result characters and the last three are `not measured`.

## 2. Fan out, one agent per segment
Call the `spawn_agent` tool with `agent_type = "tm-session-segment-analyst"` for **every** segment **at once** (at most 6 running together; wait for every one), so they run in parallel, each with its segment's path and the index path. A segment fits one agent whole, so there is no chunking and no summarizing, and each agent reads the original conversation rather than a summary of a summary.

## 3. Synthesize: repetition is the signal
- **Merge** findings that are the same problem seen twice.
- **Put repetition first.** A finding whose owner turns appear in two or more segments is the strongest evidence this suite can get that a stage is wrong: the owner said it once, the flow did not learn, and they had to say it again.
- **Drop any finding without an owner turn** (uuid, timestamp, quote). This is the rule that keeps the report from becoming narrative. The one exception is the **Environment** section below, whose evidence can be the segment and the tool calls the extract kept, or a line of a steering file.
- Keep each finding's level (`references/skills/retro/levels.md`). When two agents gave the same problem different levels, the lower one wins unless the evidence shows it would recur on any project.
- **Filter what gets promoted.** Before a `repo-skill` finding's change says "make it a skill" or "add it to a guide", run it through `references/skills/retro/promotion-filter.md`: not findable in five minutes, specific to this codebase, cost real effort, and a trigger the task will actually contain. One that fails stays a finding, marked with the question it failed; it is not proposed as a skill or guide.

## 3b. The environment: this stage owns it
A session shows what no artifact records, so this is where the environment lens (`references/skills/retro/environment.md`) runs in full, on its two tracks: what each problem cost this session, and what change to the environment prevents it next time.
- **From the segment analysts' environment signals** (tool calls with their outcome, the one exception to the owner-turn rule): navigation (a run of searches before the file was found), automated checks (an error, then retry: a failed call the agent repaired itself, which no owner turn records; propose the check that would have caught it before the run), tool economy (a large result where a narrower call would do, or a costly call repeated), information access (something the agent could not see).
- **From owner turns**: a correction the owner had to make twice about the same convention is a standard; classify it **mechanical** (propose the lint rule, hook or CI job that would catch it) or **judgement** (a line in the stack guide or the review standard). A `CLAUDE.md` instruction the owner had to repeat is not working where it is: say what should replace it (a check, a pointer, a skill).
- Give each environment finding its level like every other finding: a gap in the plugin's own stages is `flow`.
- Order the environment findings most severe first, as the lens says.

`$thasmorato-skills:tm-retro` reads these sections for the session side of its environment, so write them even when they are short.

## 3c. The steering files
The steering files are the one category read from the files themselves, set against what the session shows. Read the ones the harness of this session loaded:
- **Claude Code**: the repository's `CLAUDE.md` or `.claude/CLAUDE.md` (the root's, and a subproject's when the session worked in one), every file one of them imports with an `@path` line, and the owner's own: `CLAUDE.local.md` and the global `~/.claude/CLAUDE.md`, which loads into every project.
- **Codex** (the extract ran with `--harness codex`): the repository's `AGENTS.md`, the root's and each one down to the directory worked in, and the owner's global `~/.codex/AGENTS.md`.

Read the `writing-for-agents` skill (`references/skills/writing-for-agents/index.md`), and run every instruction in those files through two of its tests for a sentence:
- **No-op**: the agent would do the same without the line, because the line states what it does by default. The session is the evidence: name a turn where the line applied and what the agent did.
- **Wrong home**: a rule only one kind of task needs. A mechanical one becomes a check; a judgement one moves to the stack guide or the review standard that `review-standards` reads, and the steering file keeps a pointer.

**Not exercised** is the third outcome: an instruction for a task this session never did (closing a browser, the bug procedure) is listed under that name with no verdict. One session cannot fail a rule for a rare task.

An instruction the owner had to repeat in this session fails where it is, whatever the tests say: name what should replace it (a check, a pointer, a skill).

Each line that fails is an environment finding under **Steering files**: the file and the line, the test it failed, and where it should go. A line of a repository file is quoted. A line of a file the owner keeps for themselves (the global file, `CLAUDE.local.md`) is cited by file and line number, never quoted or paraphrased: this report lives in the project, where others read it, and that file does not. Its finding names the kind of home (a check, a stack guide, a pointer) and says the change is the owner's to make outside this repository. The level is `repo-skill`. **Done when** every instruction of every file read has passed, is a finding or is listed as not exercised, and a file that does not exist is named as absent.

## 3d. The cost
Copy the Cost by stage table from the index.md into the report, the Stage cells as the extract wrote them (`$thasmorato-skills:tm-retro` finds a ticket's cost by the slug in its rows), and sum it into the frontmatter's `cost`. The one column the extract cannot count is the wasted calls: take them from the segment analysts' tool-economy signals (a costly call repeated, a chain one command would replace), per stage, citing the segment. The extract counts; the analysts judge; nothing in this table is estimated.

## 4. Write
Write `docs/meta-retro/<YYYY-MM-DD>-<session-id>.md`, filling `references/templates/meta-retro.md`. It lives in the project: a finding can be specific to it.

Record the report: `node "references/scripts/report-registry.mjs" record docs/meta-retro/<YYYY-MM-DD>-<session-id>.md` adds it, with its counts by level, to the registry `$thasmorato-skills:tm-flow-report` reads.

**Then stop.** Show the repeated findings first, then the findings by level. A `flow` finding is never applied here: it waits for `$thasmorato-skills:tm-flow-report`. Each `repo-skill` and `repo-code` finding names the stage that owns its file, for the owner to run if they choose. This stage records; it changes nothing.
