> Part of the `doc-validate` skill (see `<plugin root>/agent-references/skills/doc-validate/index.md`). Read by the writers of the living documents when an amendment changes a decision, and by their commands (`$thasmorato-skills:tm-prd`, `$thasmorato-skills:tm-hld`, `$thasmorato-skills:tm-fdd`, `$thasmorato-skills:tm-components`, `$thasmorato-skills:tm-boundaries`) when the writer's return lists one.

# A decision the amendment changed

A **changed decision** is something the document had decided and now decides otherwise: a contract, a boundary, a technology, a rule, an error behavior. An addition, a rewording and a corrected citation leave every decision as it was, and stay out of the report.

## For the writer: one line each, with its record
In your return, one line per changed decision: the section, what it said, what it says now, the source that changed it, and its **record**. Find the record in `docs/adr/index.md` and `docs/adr/potential/index.md` (list the two folders when an index is missing), opening the ADRs the decision touches:

- `recorded: <ADR number or Potential slug, with its title>`: that record already states what the section says now, and the document caught up with it.
- `contradicts: <ADR number and title>`: an accepted ADR decided otherwise, and its text is now false.
- `below the bar: <the test it fails>` or `clears the bar: <why>`: no record covers it, so judge it by `<plugin root>/skills/domain-model/adr-bar.md`.

Done when every changed decision of the amendment has a line, and every line carries one of the four records.

## For the command: the hand-off
Show the list grouped by record, and name an ADR command for the first group only.

1. **`contradicts` and `clears the bar`**: show each in full (what it said, what it says now, the source, and the ADR it contradicts or why it clears the bar). Write one line per decision for the owner to type, ahead of the stage's validator in the next-step line, because the validator reads the record: `$thasmorato-skills:tm-adr-propose "<the decision, in one sentence>"`.
2. **`recorded` and `below the bar`**: one line each, with the record or the failed test. Nothing is owed for these: the document holds the decision, and its diff on the branch holds the change.

With nothing in the first group, say so in one line and give the stage's own next step. A decision of the second group becomes an ADR when the owner asks for it, through the same `$thasmorato-skills:tm-adr-propose` line.
