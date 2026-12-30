---
name: change
description: Take a change of a decision the documents already hold; record it once, find where the old decision is written, show the radius and the route before anything is rewritten, then amend the radius in one pass. Use from /tm-change.
disable-model-invocation: true
user-invocable: false
---

> Read by path, not loaded: `${CLAUDE_PLUGIN_ROOT}` in this file is the plugin root, the folder that holds the `skills/` this file is in.

`/tm-change "<the new decision>" [<effort>]` takes a **change**: the owner replaces something an approved document decides, so the old text becomes false. An addition that leaves the old text true is not a change: it goes to the stage of its document.

The **radius** is every place the old decision is written. The **route** is the stages that own those places, and no other: a change does not reopen every stage in order.

## 1. Record the change
Write `.scratch/<effort>/changes/<slug>.md` before any search, in the effort given or a new one named by the change:

```markdown
---
kind: change
status: recorded
decided: <YYYY-MM-DD>
terms: []
---

# Change: <the new decision, in one sentence>

- **Was:** "<the old decision, quoted from the document that holds it>" (`<path#section>`)
- **Is now:** <the new decision>
- **Why:** <the owner's reason, in their words>
- **Source:** <the conversation, or the brief or decision map by path>

## Radius

## Route
```

`status` goes `recorded`, `mapped` (step 4), then `amended` after the pass, or `abandoned` when the owner gives it up at the gate.

The change arrives decided. A change whose new decision is still open is not one yet: name `/tm-interview` or `/tm-decision-map`, and stop.

## 2. Is it an ADR's matter?
Read `${CLAUDE_PLUGIN_ROOT}/skills/domain-model/adr-bar.md`. When the old decision is in an accepted ADR that still clears the bar, or the new one clears it, the route opens with `/tm-adr-propose "<the new decision>"`. A product rule recorded as an ADR is amended in the document it belongs to, and the radius says the ADR goes to the review.

## 3. Find the radius
1. **The terms.** The words the documents use for the old decision, never a paraphrase: read the section **Was** quotes and the glossaries (`node "${CLAUDE_PLUGIN_ROOT}/scripts/glossary.mjs"`), and take the term, its ids (a requirement, an ADR, a component's name) and the identifier the code gives it. Record them in `terms`.
2. **The search.** `node "${CLAUDE_PLUGIN_ROOT}/scripts/change-radius.mjs" --term "<term>" --term "<term>"` prints every section that names one: every text file under `docs/` (the living documents and their parts, the features, the accepted ADRs), the glossaries, an open effort's scope, cut and criteria, and the tickets, node maps and plans, with finished tickets apart under `shipped`. What it did not search is under `skipped`, by reason and with the count (pictures, the records of a run, the ADRs that no longer bind, a finished effort): read the reasons, and open by hand a file among them that could hold the decision.
3. **Read each candidate** and give it one verdict: **false** (it states the old decision), **cites** (it depends on the decision without stating it: checked again after the amendment), or **mentions** (it stays true: out, with the reason in a few words). A term that finds nothing where the decision plainly lives is the wrong term: search again before trusting an empty radius, and compare with `searched`.
4. **Search what the false sections define.** A false section carries ids of its own (a requirement, a contract, a component). Run the search once more with them: what derives from a false section is in the radius even when it never names the term.

**Done when** every candidate has a verdict and the second search added no section.

## 4. Show the radius and the route
Before any rewrite, one table per layer (product, architecture, features, ADRs and glossaries, work), a row per section: the document, the section, the words that become false, quoted, and the verdict. Then:

- **the count**: documents and sections in the radius, out of how many were searched, and how many files were skipped;
- **the route**: the `route` the script printed, without the stages whose every section was **mentions**, each command with its arguments, in that order;
- **the validations**: the pairs with an end in the radius, which `/tm-doc-validate` judges by its delta. The other pairs do not run;
- **shipped work**: the finished tickets that cite the decision. Their code holds the old decision, and the change needs a ticket for it, which `/tm-tickets <feature>` cuts.

Write the tables under `## Radius` and the commands under `## Route` in the change file, and set `status: mapped`.

## 5. Gate
The owner reads the radius and chooses, as a structured choice: go on with this route, narrow it (naming what leaves, and why it stays true), or abandon the change (`status: abandoned`, with the reason). The cost is on the table before anything is rewritten.

**When the owner goes on**, read `${CLAUDE_PLUGIN_ROOT}/skills/change/amend.md`: the documents of the radius are amended in one pass and validated once. A stage the owner runs afterwards is given the change file as its source.
