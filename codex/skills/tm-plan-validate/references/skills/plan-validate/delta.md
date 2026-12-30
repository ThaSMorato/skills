> Part of the `plan-validate` skill (see `references/skills/plan-validate/index.md`), read when the plan already has a `validation.md`.

# A validation after the first
A verdict is for the parts it read. From the repository root, run:

`node "references/scripts/validated-state.mjs" --since <validation.md> <plan.md> <the ticket> <the node map>`

It compares each part the last validation recorded under `## Validated state` (an SI, a section of the ticket or of the node map) with the files as they are now.

- **`recorded: false`:** the last validation predates the record. Validate the whole plan.
- **Nothing changed, added or removed:** the verdict stands. Say so, with its `status`, and judge nothing again: a second run over the same text repeats the first. When `plan_sha256` no longer matches all the same, only a field that moves by itself did (the revision, the model): rewrite `plan_sha256` and `plan_revision`, and nothing else.
- **`(frontmatter)` changed:** a field the rules are chosen by moved, the plan's `type` or `gear`. Validate the whole plan.
- **`(frontmatter)` added, and nothing else:** the last validation predates that row. The verdict stands, and the new state records it.
- **A delta:** judge the parts that changed or were added, and what cites them:
  - an SI that changed, with every SI that depends on it or shares an AC with it;
  - the ACs a removed SI owned (`CV`) and the SIs that depended on it (`DG`);
  - a section of the ticket or of the node map that changed, with every SI that cites it;
  - the checks that read the plan whole, whatever changed: `CV`, `DG`, `DS` and the mechanical check.

  Every other part keeps the verdict it had: its open findings stay open, its resolved ones stay resolved, and its rows of `## Sources checked` stay.

The report says which parts were judged again and which kept their verdict. Then write `validation.md` as always, `run` + 1, with the new `## Validated state`.
