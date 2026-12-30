> Part of the `asking` skill (see `references/skills/asking/index.md`). Read when the arguments carry `unattended`: nobody answers during this run.

## 9. A session nobody answers

`unattended` among a stage's arguments says no one is at the keyboard: a question asked in the middle of a step stops the run until someone comes back. It is a word of its own. `continuous` skips a pause; `unattended` changes what a gate does. Without the word, every gate is asked as written.

**A gate, in order:**

1. **A standing answer** ([`references/skills/asking/standing-answers.md`](standing-answers.md)) is applied, as in any session. One that asks for what this session may not do (open the pull request, write to the tracker, follow CI, push) is not applied: it becomes a flagged item, for the owner to do after.
2. **With none, one of three exits:**
   - **Decide and record**, the default. Decide from the approved documents, in their order (ADR, FDD, ticket, plan, guidelines), and write it where the stage keeps its record (`progress.md` under the SI, or the stage's own output): `- **Decided unattended:** <the gate>: <the decision>, from <the document and the line>`.
   - **Go on, flagged.** What the owner has to see and does not hold up the rest goes under `## Flagged for the owner` in the stage's record, with its evidence, and is repeated in every report from then on. `$thasmorato-skills:tm-pr` opens the body with these.
   - **The run's question.** One for the whole run, asked last: finish everything the answer does not touch, then stop with it. It is read without this session, so it carries the ticket, the file, what was tried, the options and what each costs.

**Never decided here, whatever the documents seem to say:** a change of scope; a conflict between an ADR, the plan and the ticket that their order does not settle; a product choice; a value no source gives; a consent a tool requires; an act that leaves the machine or cannot be undone (a push, a pull request, the tracker, deleting data). Each is flagged or becomes the run's question, as its row below says.

**The prompt that started the run wins on two subjects:** what this session cannot do (the base of the branch, a browser, a time limit, who commits) and what happens between stages (which one comes next, who starts it). When it says a means is missing, do what the gate's row says without it and flag what went unchecked. **How a stage works inside is this plugin's**: the steps of the stage hold, except at a gate of the table below. There the row replaces what the stage says to do at that gate (stop, ask, wait for the owner's OK): the stage wrote it for an owner who is present.

Nothing is recorded as a standing answer in this session: there is no owner to say yes.

## Gate by gate

| Stage | The gate | Unattended |
|---|---|---|
| implement | on the trunk, or a dirty tree | Files the run was told to leave alone stay as they are, and the run goes on. On the trunk, or dirty with files nobody named: the run's question, before any code. |
| implement | a conflict while updating from the base | Not resolved here: leave the tree as it was and flag it. |
| implement | dependencies out of step with the lockfile | Install when `## Workspace` or the guidelines allow it, and record it; otherwise the run's question. |
| implement | something `## Workspace` does not allow | Not done. Flag what it left unverified. |
| implement | the pause between SIs | No pause: `unattended` implies `continuous`. |
| implement | a suppression that is right (a false positive, a generated file) | Not added. Flag it with the reason, and the check stays in **Not verified**. |
| implement | a failure that does not reproduce | Look for the cause first. When it is not found: *not reproduced*, with the runs, the log and the machine's load; flag it and go on. |
| implement | an SI only the owner does (`Done by: owner`) | Not run. Flag it with the SIs that wait on it, and go on with the rest. |
| implement | three failed attempts, or a defect of the plan | The run's question, after the SIs that do not depend on it. |
| tdd | removing the pinned tests | They stay, skipped, under a title that says to delete them once read, and are flagged: the one skip the implement's ban on skipped tests does not cover. Never removed here. |
| tdd | the seams | Decide from the plan and record. |
| diagnose | no feedback loop can be built | The run's question, with what was tried. |
| acceptance | the server is down | Start it when `## Workspace` allows; otherwise every item that needs it is *not verified*, flagged. |
| acceptance | a simple failure | Fixed here, test first, and recorded. An item that fails again is flagged and goes back through the loop. |
| acceptance | the owner reads the not-verified list | Flag the list. The stage ends without "done". |
| review | the cut | Every confirmed critical, high and medium. |
| review | a fix that changes what the user observes, or a value no source gives | Not fixed: `deferred`, flagged. |
| review | close, or another round | Close when nothing confirmed is left inside the cut; otherwise one more round. The third `dirty` run is flagged, and the review closes. |
| review | the second opinion | Named in the report. |
| pr | a visible change with no acceptance record | The body is written, with the change at the top of Merge danger, and flagged. |
| pr | opening the pull request, the tracker, CI | Not done here. The body is written and each is flagged. |
| plan | the slicing | Decide and record in `## Slicing`, with what it rests on. |
| plan | a `> Needs Input` | The run's question. |
| tidy, trim | which proposals to apply | Those that keep behavior and the stage rates safe, each recorded; the rest are listed. |
| any | the next stage | Named in the report. |
