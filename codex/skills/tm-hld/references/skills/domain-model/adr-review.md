> Part of the `domain-model` skill (see `references/skills/domain-model/index.md`). Read by `adr-analyzer` when `$thasmorato-skills:tm-adr-identify` passes `--review`.

# Reviewing the accepted ADRs
An ADR written before the bar existed, or before the code moved, keeps binding every stage that reads it. Each accepted ADR is read against two rules. Nothing here deletes or rewrites an ADR: the review proposes, the owner decides one by one, and an ADR that leaves stays in its file, marked.

## The two rules
1. **It no longer clears the bar** (`references/skills/domain-model/adr-bar.md`, beside this file). The usual case is a product decision: a price, a rule, a workflow, a list. Say which test it fails and where its content belongs, by that file's *Where a decision below the bar goes*.
2. **The code no longer follows it.** Find the decision in the code as it is today: the dependency, the boundary, the pattern the ADR names. Evidence is a `file:line` that contradicts it, or the commit that removed what it decided. An ADR whose components no longer exist is this case too.

## One verdict per ADR
| Verdict | When | Proposed |
|---|---|---|
| `keep` | clears the bar, and the code follows it | nothing |
| `leaves` | fails rule 1 whole | its content moves to the destination; the ADR becomes `status: deprecated` with `moved-to` |
| `split` | a structural decision with a product rule inside | the rule moves out; the ADR keeps the structural part, and its amendment says what left |
| `drifted` | fails rule 2 | `superseded` when a later ADR or the code shows what replaced it, `deprecated` otherwise, with the evidence |

An ADR that fails both rules is `leaves`: there is nothing to follow.

## The record
Write `docs/validation/adr-review.md`, replacing the one before:

```markdown
---
kind: adr-review
reviewed_commit: <git rev-parse HEAD>
reviewed_at: <YYYY-MM-DD>
adrs: <count read>
by_verdict: {keep: <n>, leaves: <n>, split: <n>, drifted: <n>}
---

# ADR review

| ADR | Verdict | Rule | Evidence | Proposed | Owner |
|---|---|---|---|---|---|
| [ADR-0012](../adr/0012-<slug>.md): <title> | leaves | 1: product behavior (a price) | "<the sentence that decides it>" | PRD, a requirement whose origin is this ADR: `$thasmorato-skills:tm-prd` | pending |
```

**Owner** starts `pending`. The command records each answer there: `accepted`, or `declined` with the reason, which the next review reads before proposing the same again.

**Done when** every accepted ADR has a row, every row but `keep` quotes its evidence, and no ADR file changed.
