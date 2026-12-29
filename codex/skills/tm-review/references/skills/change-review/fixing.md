> Part of the `change-review` skill (see `references/skills/change-review/index.md`), read when the report has a `confirmed` or `pre-existing` finding.

# Deciding what to fix, and fixing it
The user decides what to fix. Ask it as one structured choice (gate `review: cut`), the cut by severity first: **fix every confirmed critical, high and medium, docs included** (recommended), **also the lows**, **choose per finding**, **none now**. A confirmed finding left out of the recommended cut, inside a severity it covers, is named with the reason. Then, per finding where they apply:
- **A fix that changes what a caller or the user observes** (a limit, a control, a text, a contract, a new acceptance criterion) is its own question, before any code: the review found the problem, and the owner decides what the system does about it.
- **A value no source gives** (the new limit, the words of a message) is asked without a recommendation: a recommended value is an assumption in disguise.
- **A finding that cites a rule the project wrote** (a guideline, a stack guide, an ADR) recommends complying; deviating is the other option, and an ADR if it should last.
- **A finding against a decision approved above this ticket** (the FDD, the plan) that changed after the approval: the recommended option is to deliver as approved, with a follow-up for the change; reopening the approved design is the other.
- **A pre-existing defect that blocks one of this ticket's ACs** is offered as fix in this ticket: an AC this ticket cannot pass is this ticket's to fix, however old the cause.

### Fixing what was chosen
Choosing the fixes starts the loop: fix them now, most severe first, each test-first through the `tdd` loop when it changes behavior. A fix that adds an acceptance criterion names the SI that owns it, or a new SI the owner adds with `$thasmorato-skills:tm-plan <slug> amend "<the change>"`; a criterion nobody owns is not checked by anyone. A fix to UI or CSS is measured in the browser (the computed style of the element, the checks in `references/skills/acceptance/visual-checks.md`) before it counts as fixed: a style that looks right in the diff can lose to a rule above it in the cascade.

Every finding leaves this phase with a line in the review file, under its verdict: `- **Outcome:** fixed (<file:line or commit>)`, `declined (<the reason>)` or `deferred (<the follow-up>)`. The phase ends with a structured question (gate `review: close`): close the review, with every outcome written, or another round (`run` + 1).

**The third `dirty` run stops the loop.** A review is `dirty` while it has confirmed findings inside the recommended cut. When `run` reaches 3 and it still is, say so before the findings and hand the decision to the owner as one structured choice: merge with the findings listed, amend what is upstream of the change (the plan or the ticket, when the findings keep coming from them), or one more round, saying what changes this time. Agreement between models, or of one model with itself, does not prove the change right: a round with nothing new repeats the last one.

**A finding the user declines with a reason that will still hold next time** (a deliberate trade-off, a convention the lens did not know) is offered for `docs/declined.md`, in the format of `references/templates/declined.md`, so the next review does not raise it again. A passing reason is not recorded, and a reason that is really an architectural decision is an ADR (`$thasmorato-skills:tm-adr-generate`). Nothing here edits code: persisting the findings and their verdicts is a record of what was reported, not a change to the work.

Once the findings the user chose are fixed, rewrite the ticket's `progress.md` frontmatter for the ticket as it now stands (`unverified`, `failed_deliverables` and `status`, as `$thasmorato-skills:tm-implement` defines them), so `$thasmorato-skills:tm-retro` measures the fixed work and not the work before review.
