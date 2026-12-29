> Part of the `change` skill (see `references/skills/change/index.md`). Read after the gate, when the owner goes on with the route.

# The amendment, in one pass
The radius is known and the change is recorded, so the documents are amended together, in this session: a stage a session is what made one change cost three days. This is the one place a stage calls the writers of others. It calls writers and never a stage: no command is run for the owner.

## 1. Before the pass
- **The ADR first.** When the route opens with `$thasmorato-skills:tm-adr-propose`, the owner runs it before the pass: the writers read the record it leaves. Stop on that command.
- **Say the branch.** The pass edits several approved documents at once, and `git diff` on that branch is the whole amendment.

## 2. A small radius is amended here
One document, at most three sections, every one **false** by the same sentence (a line of the boundary contract, a value in a rule, a name): rewrite those sections yourself, each citing the change file as its source, and go to step 4. No writer is dispatched for a line.

## 3. One writer per document, all at once
| Stage that owns the document | For its document |
|---|---|
| `$thasmorato-skills:tm-prd` | call the `spawn_agent` tool with `agent_type = "tm-prd-writer"` |
| `$thasmorato-skills:tm-hld` | call the `spawn_agent` tool with `agent_type = "tm-hld-writer"` |
| `$thasmorato-skills:tm-components` | call the `spawn_agent` tool with `agent_type = "tm-component-mapper"` |
| `$thasmorato-skills:tm-decompose` | call the `spawn_agent` tool with `agent_type = "tm-decomposer"` |
| `$thasmorato-skills:tm-fdd <feature>` | call the `spawn_agent` tool with `agent_type = "tm-fdd-writer"`, once per feature |
| `$thasmorato-skills:tm-boundaries` | call the `spawn_agent` tool with `agent_type = "tm-boundary-architect"` |

Make every call the radius needs, all **at once** (at most 6 running together; wait for every one) so the writers run together. Each is passed:

- the change file, as the amendment's only source: it reads no other writer's output;
- its sections, each with the verdict and the quoted words;
- the order: amend these sections and nothing else, keep every id, set the document's `status` to `in review`, and cite the change in each amended section the way the document records an origin;
- what to return: the sections amended, any section it had to touch outside its list, with why, and the decisions changed (`references/skills/doc-validate/changed-decisions.md`).

A glossary term in the radius is rewritten here, with the `domain-model` skill. A section a writer touched outside its list is the radius growing: add it under `## Radius`, and say so.

## 4. Validate once, by the delta
Call the `spawn_agent` tool once per pair with an amended end, all at once (at most 6 running together; wait for every one): each agent is told to read `references/skills/doc-validate/index.md` and follow it for its pair. Its `delta.md` judges the amended sections and what cites them, in a context that did not write them. A pair with no amended end is not run.

**Once.** A `dirty` pair is not fixed and validated again here: the verdict is on disk, and its stage, typed with nothing after it, revises against it.

## 5. The work that cited the decision
An open ticket in the radius is amended by `$thasmorato-skills:tm-tickets <feature>`, which the route already holds.

**A ticket set or a plan already validated goes back to `dirty`**, so nobody builds on a verdict the change made false. In `.scratch/<feature>/tickets-validation.md` and in the `validation.md` of each plan the radius names: set `status: dirty`, add one to `open_issues`, and add one finding under `## Findings` (`IV` for a ticket set, `IC` for a plan, with the next number), whose **Where** is the section the radius names and whose reason quotes the change file. A ticket or a plan the radius does not name is left as it is.

## 6. Report and close
Set `status: amended` in the change file, and leave under `## Route` what is still owed. Report the documents amended with their sections, each pair's verdict, what went `dirty` and why, and the decisions changed, by their hand-off. Close on the next command, per the hand-off: the stage of the first `dirty` pair, else the first stage of the work.
