---
name: tm-doc-validate
description: Validate a design document against the one it came from before the human gate (coverage both ways, contradictions, glossary drift, unanswered RNFs) with a clean/dirty verdict.
argument-hint: '<from> <to> (e.g. "prd hld"), or omit to validate every available pair'
disable-model-invocation: true
---

Read `${CLAUDE_PLUGIN_ROOT}/skills/doc-validate/SKILL.md` and follow it to check: $ARGUMENTS

> Call the Skill tool with `thasmorato-skills:asking` before you report or ask.

With no argument, validate every pair whose two documents exist: `brief → prd`, `prd → hld`, `prd → features`, `hld → components`, `features → fdd`.

Before delegating, confirm both sides of each pair exist: a missing target should fail here, with the name of the command that produces it, not inside the check.

After it returns, show for each pair: the verdict, the open issues most-severe first, and (first, because it is the one nothing else looks for) anything in the **coverage** category, where the source said something and the target dropped it.

If any pair is `dirty`, the fix goes back to the stage that wrote the document: its command, typed with nothing after it, reads this verdict and revises against it (`${CLAUDE_PLUGIN_ROOT}/skills/doc-validate/reentry.md`). A hand edit of the file works too. Then this stage again.

**A clean document is approved here.** When every pair that targets a document is `clean` and its `status` is not `approved`, ask whether to approve it, one structured choice per document: approve, read it first, or request changes. On "approve", set `status: approved` in the document's frontmatter; on "request changes", `changes-requested`, with what the owner asked written as the next amendment's input. The approval is the owner's own each time: no standing answer gives it. Then close on the next command, per the hand-off.
