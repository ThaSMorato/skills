> Part of the `domain-model` skill (see `references/skills/domain-model/index.md`). Read before writing a term, and by `$thasmorato-skills:tm-doc-validate` when it judges a glossary.

# The glossary bar
A glossary holds the words the people of the domain say to each other, one meaning each. An entry clears the bar when one of them would say the word, and a newcomer would get it wrong without the entry.

## What an entry needs
- **One line.** What it is, and what it is not when that is the usual confusion. A second sentence saying how it works is a rule: it belongs to the PRD or the FDD.
- **Its own words defined.** Every domain term a definition uses has an entry of its own. A term used and not defined is a missing term, hidden inside the glossary.
- **Its `Avoid`.** The synonyms nobody should write for it, the bare word of a prefixed homonym included ("account" when the terms are Billing Account and User Account).

## What does not belong
| Reason | The entry is | Its content goes to |
|---|---|---|
| `implementation detail` | a table, a class, a job, a field: how the thing is built | the code, or the FDD |
| `generic` | a word of programming or of the trade at large, meaning what it means everywhere | nowhere |
| `unused` | a word no role of the product says, and no requirement or criterion uses | nowhere |
| `value` | a number, a limit, a price, a duration | the requirement that sets it |
| `out of scope` | a term of work the scope left out | the brief's open questions |

## Choosing between words
When a sentence is hard to say, or two words compete for one thing:

1. Write two or three scenarios in which the thing appears, and say each with each candidate. The word that leaves no sentence ambiguous wins.
2. Between words that tie, prefer the one the users say, then the one the code already uses: `node "references/scripts/glossary-terms.mjs" count "<candidate>" "<candidate>"` prints how often each is written.
3. One word over a phrase. A status reads without stutter beside its noun ("order shipped", never "order order-shipped").
4. The losers go to the winner's `Avoid`.

## Pruning a glossary
`node "references/scripts/glossary-terms.mjs" check <glossary>` prints the entries that fail a mechanical test, each with its reason (`implementation detail`, `value`, `longer than a line`, `defined twice`, `avoided by <term>`), and the glossary's `bytes` and `terms`. They are candidates: read each one. Then add what no script can tell: the entries that are `generic`, `unused` or `out of scope`, and the terms a definition uses with no entry of their own.

Show every exit and every rewrite with its reason, and the owner confirms each: **nothing leaves a glossary unasked**. What leaves takes its content where the table says. Report the bytes and the count of terms before and after.

## Drift
`node "references/scripts/glossary-terms.mjs" drift <glossary>` prints where the code and the text a user reads still say a word under `Avoid`. It is a list for `$thasmorato-skills:tm-tidy` to work from: this skill renames nothing.
