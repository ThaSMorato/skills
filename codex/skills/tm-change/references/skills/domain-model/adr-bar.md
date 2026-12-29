> Part of the `domain-model` skill (see `references/skills/domain-model/index.md`). Also read by `adr-analyzer`, by `hld-writer` when it flags a candidate, and by the writers of the living documents when an amendment changes a decision.

# The ADR bar

An ADR is **architectural memory**: a commitment that is expensive to walk back, whose reason stops being obvious. A decision clears the bar when it passes all four tests:

- **Structural**: it shapes how the system is built or integrated, across components, modules or teams: a boundary, where state lives, a communication pattern, a public contract other systems consume, a security or money boundary.
- **Evident**: a future reader needs the reason, because the choice looks wrong or arbitrary without it.
- **Stable**: expected to hold for months or years. A decision that still moves from one iteration to the next is not memory yet.
- **Costly to reverse**: undoing it means a migration, a rewrite across modules, a contract others depend on, or production data already in its shape.

A decision that fails one stays where it is written (the PRD, the HLD, the FDD, the code): the file's diff records that it changed, and the effort's source records why.

## Base technology clears it by default
Choosing or replacing one passes the four tests by nature: an infrastructure service (database, cache, broker, search), the primary framework or platform, the data-access layer, the API protocol, and domain-critical infrastructure (the payments provider, the auth scheme, AI/ML, real-time, media, IoT). A change of behavior in an area that already uses one (a price shape on the payments provider in place, a field behind the auth already chosen) goes through the four tests like any other decision.

## Below the bar
- **Product behavior**: a requirement, a business rule, a workflow, a price, a path, a name, a list that gained or lost an entry.
- **Domain entities and relationships** (what is modeled). A modeling style ("immutable Value Objects") can clear the bar.
- **A change of mind that is cheap to undo**: unreleased, inside one module, with no production data in its shape.
- **A single config value** that is tuning, with no system-wide constraint resting on it.
- **Trivial or local**: one or two files, no cross-module, contract, security or performance impact.
- **A part of a larger decision**: it joins that decision's ADR as one of its items.
- **A temporary choice**: a spike, a proof of concept, a workaround with an end date.
- **A document catching up**: a rewording, a citation, or a section that now states what an ADR or a Potential ADR already records.

## Where a decision below the bar goes
A decision that is not an ADR is still written down, by the stage that owns its document:

| The decision is | It goes to | By |
|---|---|---|
| product behavior, a business rule, a price, a workflow | the PRD, as a requirement | `$thasmorato-skills:tm-prd` |
| a feature's contract, flow or rule | that feature's FDD | `$thasmorato-skills:tm-fdd <feature>` |
| what is modeled: an entity, a relationship, a term | the glossary, and the FDD that uses it | `$thasmorato-skills:tm-fdd <feature>` |
| local to one module, or a tuning value | the code, with a comment that says why | the ticket that changes it |
| temporary | the ticket or the plan that carries it, with its end date | `$thasmorato-skills:tm-tickets <feature>` |

## A change to a recorded decision
An accepted ADR is amended or superseded when a change contradicts what it decided, so its text would now be false. A change that adds detail under an ADR, or that the ADR already covers, leaves the ADR as it is.

## The order
One decision can match two of the sections above. Apply them in this order; the first that matches decides:

1. A change that contradicts an accepted ADR **that still clears the bar** is kept, as that ADR's amendment. Contradicting one that no longer clears it (a product rule recorded as an ADR) is an amendment of the document the rule belongs to, by the table above, and the ADR goes to the review (`references/skills/domain-model/adr-review.md`, beside this file).
2. A temporary choice stays below the bar, a base technology included: the database of a spike is not memory.
3. A base technology chosen or replaced clears it.
4. Anything else on the below-the-bar list stays below.
5. Any other decision clears it by passing all four tests, and stays below when it fails one.
