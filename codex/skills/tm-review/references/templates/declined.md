<!--
TEMPLATE: declined (proposals the owner turned down, so no stage proposes them again)
Read by $thasmorato-skills:tm-tidy, $thasmorato-skills:tm-trim and $thasmorato-skills:tm-review before they propose; appended to when the owner declines a proposal
for a reason that will still hold next time. APPEND-ONLY: never edit or delete an entry; when a reason
stops holding, add an entry that says so (`Status: reopened`, with the date and why).

BEFORE PROPOSING: a proposal that matches a `declined` entry (the same kind of move, over a scope the
entry covers) is not proposed again unless its Revisit when has happened. The stage says which entries
suppressed what ("skipped 2, per D-004 and D-011"), so a suppression is never silent.

WHAT GOES IN: a decline whose reason a future proposer would need in order not to propose the same
thing again. "We keep the two handlers separate: they will diverge when the B2B rules land (ticket 14)."
WHAT STAYS OUT: passing reasons ("not now", "out of scope for this ticket") and self-evident ones. Those
are answered in the moment and recorded nowhere. A reason that clears the ADR bar
(references/skills/domain-model/adr-bar.md) is an ADR instead: offer `$thasmorato-skills:tm-adr-propose`.
-->

# Declined proposals

## D-<NNN>: <the proposal, as the stage stated it>
- **Proposed by:** <tidy | trim | review (lens)> · <the stage's output file>
- **Scope:** <the files, path or glob it applies to>
- **Kind:** <the rule, criterion or finding category: e.g. tidy rule 3 duplication, trim footprint, review quality Feature Envy>
- **Reason:** <the owner's reason, in their words where possible>
- **Revisit when:** <the event that would make the proposal right after all, or `never`>
- **Decided:** <owner>, <YYYY-MM-DD>
- **Status:** declined
