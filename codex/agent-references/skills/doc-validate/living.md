> Part of the `doc-validate` skill (see `<plugin root>/agent-references/skills/doc-validate/index.md`). Also read by the writers of the living documents (`prd-writer`, `hld-writer`, `component-mapper`, `boundary-architect`, `decomposer`, `fdd-writer`) and by `acceptance` when it absorbs criteria.

# Living documents: amend, never rewrite

The documents under `docs/product/`, `docs/architecture/` and `docs/features/` describe **the system as it is now**, not the effort that changed it. Each effort edits them on its branch: `main` says what the system does, the branch says what it will do, and the merge applies the change. Their history is the git log and the ADRs, never the document itself.

Two kinds of document never mix:
- **State** (living): the PRD, the HLD, the component map, the boundary contract, the feature index, each feature's `README.md`, `prd.md` and `fdd.md`. Edited in place.
- **Record** (immutable): the ADRs. What an ADR decided changes only through a new ADR that `amends` or `supersedes` it.

What belongs to one effort lives in `.scratch/<effort>/` and dies with it: the brief, the decomposition, the scope (`scope.md`: the milestone, the requirements this effort adds, changes or removes, the product criteria) and the acceptance criteria per feature (`criteria/<feature>.md`).

## For the writer
**New or existing.** When the target does not exist, fill the template and write the whole file. When it exists, it is living: amend it **section by section with `Edit`**. Rewriting an existing file with `Write` erases what earlier efforts decided, and nothing downstream notices.

**Read the outline, then the sections this effort touches.** List the document's headings with their line numbers (`grep -n '^#'`), and read, by line range, every section the effort's sources touch. A living document grows with every effort; read whole on every amendment, it costs more each time until one read no longer returns it. Before adding an element, an id or a term, search the document for it (`grep -n`), so the amendment extends what is there and writes nothing twice.

**Within its budget.** After amending, run `node "<plugin root>/agent-references/scripts/doc-size.mjs" <the file>`. A section it reports is over what one read returns: split it, or move its detail to the document that owns it (a feature's detail into that feature's `fdd.md`, a serialization into its own file beside the document). `$thasmorato-skills:tm-doc-validate` fails the same check as `DS`.

**Amend only what this effort changes.** Each edit traces to the effort's source (the brief, the scope, the decomposition, the HLD). A section the effort does not touch stays byte for byte. Content marked `> Decided:` is the owner's: change it only when the source changes that very decision.

**Ids are permanent addresses.** Never renumber and never reuse one (`RF-007`, `F3`, a component name, a rule id): other documents, tickets and tests are keyed on them. A new element takes the next free id; a removed one goes to the document's `Retired` section, struck through, with the reason.

**Present tense, the whole system.** Write what the system does, not what changed: no "new", "now", "previously", "as before", "added in this effort", no markers of new or existing elements. The delta is the diff of the file on the branch, and the effort's own files say why.

**No acceptance criteria.** A criterion is the yardstick of one delivery and lives in `.scratch/<effort>/`. A living document states the behavior as a rule; `acceptance` turns a delivered criterion into one (`<plugin root>/agent-references/skills/acceptance/absorb.md`).

**Link, don't just name.** A reference to another document's id is a relative Markdown link to that document's file, by [`<plugin root>/agent-references/skills/doc-validate/links.md`](links.md).

**Cite symbols, never `path:line`.** A living document names the function, the type, the endpoint, the config key. A line number is false after the next commit.

**A changed decision is reported with its record.** When an amendment changes what the document had decided (as opposed to adding to it), read `<plugin root>/agent-references/skills/doc-validate/changed-decisions.md` and report it in your return as that file says. A decision changed in place and not reported leaves no trace of why it changed.

## For the validator (`RG-N`)
On a branch, compare the amended document with its version on the base branch (`git diff <base>...HEAD -- <path>`; the base is the branch the effort will merge into, `main` when nothing says otherwise). A **regression** is:
- an element removed or changed that the effort's source does not ask to change;
- an id renumbered or reused;
- a `> Decided:` changed with no source behind it;
- a change that contradicts an accepted ADR, with no ADR or Potential ADR that `amends` or `supersedes` it;
- text about the change instead of the system ("new", "previously", "added in").

**The contradicted ADR is found by its frontmatter.** For each decision the diff changed, read `docs/adr/index.md` (or list `docs/adr/`) and select, before reading any ADR whole, the ones with `status: accepted` whose `scope` is `repo-wide` or names the layer the changed section is about, or whose `requirements` or `features` list an id that section carries. Read what each selected ADR decided against the changed text.

The ceiling: a reworded sentence that says the same thing is not a finding. Neither is a decision that changed with a source behind it and has no ADR: most decisions sit below the ADR bar, and the document holds them. Neither is a `## JSON contract` section that left the PRD and stands, with the same content, in `prd.contract.json` beside it: it was moved, not removed.
