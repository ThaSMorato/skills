> Part of the `doc-validate` skill (see `<plugin root>/agent-references/skills/doc-validate/index.md`), read when a pair already has its validation file.

# A validation after the first
A verdict is for the sections it read. From the repository root, for each pair about to run:

`node "<plugin root>/agent-references/scripts/validated-state.mjs" --since docs/validation/<from>-to-<to>.md <every file of the pair's two sides>`

It compares each section the last validation recorded under `## Validated state` with the files as they are now.

- **`recorded: false`:** the last validation predates the record. Validate the whole pair.
- **Nothing changed, added or removed:** the pair is untouched. Do not open its documents: the verdict stands, said in one line with its `status`.
- **`(frontmatter)` changed:** a field the rules are chosen by moved (a document's `level`, the ids an ADR binds). Validate the whole pair. Added with nothing else, the last validation predates that row: the verdict stands.
- **A delta:** judge the sections that changed or were added, and what cites them:
  - a changed section of the source, with every section of the target that derives from it, found by the ids it carries (a requirement, a component, a feature, a criterion);
  - a changed section of the target, against the sections of the source it traces to;
  - an id that a removed section carried, in everything that still cites it;
  - the checks that read the pair whole, whatever changed: coverage in the omission direction, and the links.

  Every other section keeps the verdict it had: its open findings stay open and its resolved ones stay resolved.

With no argument, run the script for every pair first and report the untouched ones together, one line each, before validating the others.

The report says which sections were judged again. Then write the validation file as always, `run` + 1, with the new `## Validated state`.
