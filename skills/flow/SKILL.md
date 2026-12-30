---
name: flow
description: Say where the project stands, read from the disk, what waits for the owner, and the next command to run with its arguments. Use from /tm-flow.
disable-model-invocation: true
user-invocable: false
---

> Read by path, not loaded: `${CLAUDE_PLUGIN_ROOT}` in this file is the plugin root, the folder that holds the `skills/` this file is in.

`/tm-flow [<feature, ticket or goal>]`: you are the **coordinator**. **You never run a stage.** A Direct change is not one: it is made here. Every command and every stage skill is closed to model invocation, so only the owner starts a stage, and each stage ends at its own postflight. A coordinator that ran the next stage itself is how a plan got validated in a loop until it passed, with nobody reading it in between.


## 1. Read the disk first
The first thing this stage does, every time, is **read the disk and say where the project stands**. Not "start at stage one": scan, report, then propose. This is the most common way it is used ("where am I, what's next, what's waiting on me") and running a stage before answering that is how work gets redone.

State derives from **artifacts on disk**, never from a status file this stage maintains. Every artifact is a by-product of whoever did the work, so nothing owes an update to a document that isn't theirs, and any subcommand can run standalone without knowing this one exists. A state file would have to be written by stages that don't own it, and a state file that lies is worse than none.

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/flow-state.mjs" next`, with a ticket's slug or a loose name after `next` when the argument names one. It prints, from the disk alone:

| Field | What it holds |
|---|---|
| `frontier` | every ticket nothing blocks: where it stopped (`stopped_at`) and its next `command`, arguments included |
| `waiting` | every ticket a blocker holds, with each blocker's state in `waits_on` |
| `awaiting_merge` | the tickets whose pull request body is written: opening and merging it are the owner's |
| `retros` | the features whose tickets all finished and no retro covers, each with its `/tm-retro <feature>` |
| `documents.next` | the first living document that is missing (with its `command`) or not approved (the owner's gate) |
| `documents.dirty_validations` | each pair with a `dirty` verdict: the stage that revises it (`revised_by`, which reads the verdict by itself) and the `command` that validates it again |

**"What is next?" and "which arguments?" are answered by copying a `command` from that answer**, never by rebuilding it from memory. A blocker `implemented, no PR` is what the disk says: whether its pull request merged is `node "${CLAUDE_PLUGIN_ROOT}/scripts/blocker-state.mjs" <ticket file>`, which asks the host.

## 2. Read what the request needs
| When | Read |
|---|---|
| the request is new work, the gear of a piece of work is in question, the project is brownfield, or the scan runs in the Full or Feature gear (the checks that go stale) | `${CLAUDE_PLUGIN_ROOT}/skills/flow/gears.md` |
| `documents.next` holds a document, a pair is `dirty`, the project has no ticket yet, or an artifact looks missing | `${CLAUDE_PLUGIN_ROOT}/skills/flow/documents.md` |
| the gear is Direct and the owner asked for the change | `${CLAUDE_PLUGIN_ROOT}/skills/flow/direct.md` |
| the owner asks for the whole picture of the tickets (the matrix), or where a stage sits in the per-ticket loop | `${CLAUDE_PLUGIN_ROOT}/skills/flow/tickets.md` |
| the frontier holds two or more tickets, or the repository has more than one worktree | `${CLAUDE_PLUGIN_ROOT}/skills/flow/parallelism.md` |

## 3. Resolve the argument
- **No argument** → the whole project. Report what's missing and what's pending approval. This is the most frequent use.
- **An argument** → try to match it against an existing FDD, feature id, ticket slug, or epic. **Matches → resume** and report where that thing stopped. **No match → treat it as a new goal, and confirm that with the user before starting from scratch**; free text against slugs is a fuzzy match, and starting a new flow over an existing one is expensive to undo.

## 4. Report
**The request may have moved.** At every gate, compare the trace's `source_sha256` with the source's hash now; when it changed, show what changed (`git diff` of the source when it is tracked, else the two texts side by side) and ask whether the tickets follow it, before anything else. Before reporting a ticket done, its request-trace parts all have a ticket or an owner decision, and its acceptance record's `verified_at` is current (no change outside the tests and `docs/` since); say which is missing otherwise.

**An open decision map.** For each `decision-map.md` with `status: open`, run `node "${CLAUDE_PLUGIN_ROOT}/scripts/decision-map.mjs" frontier --effort <effort>` and report its frontier: the open decisions nothing open still blocks, each with its type and the stage that resolves it, the ones another session took (`in_progress`), and what is still open elsewhere. Two or more on the frontier can run in sessions of their own at the same time: say so. While the map is open, the effort's next stage is the one its `Next step` names, or `/tm-decision-map <effort>` to record what came back.

Announce, in this order: **where the project stands**, **what is waiting for your approval** (artifacts whose `Status` is `draft` or `in review`, and any `dirty` validation), and **the next stage**, as the command for the user to type, copied from what `next` printed, and stop. The command is the last line, written out with its arguments and "you run it", after `/clear` (*"you run: `/clear`, then `/tm-plan 02-export`"*): the stages hand off through files, so the next one starts in a fresh context and loses nothing. It is never one of the options of a question, because an answer to a question is not the owner starting a stage. When the owner's last turn is a command typed as plain text that did not load, say in one line to send it again with the `/` first.

Each stage reports when it ends, and `/tm-flow` again shows where the project stands and what comes next; the user can stop, redirect, or jump stages at any gate.
