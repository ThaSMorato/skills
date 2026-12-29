> Part of the `doc-validate` skill (see `<plugin root>/agent-references/skills/doc-validate/index.md`). Read by a stage that writes a document, before it writes: a verdict about that document may be waiting.

# A stage run again reads its verdict
The owner does not type "dirty validation" after the command: the verdict is on disk, and the stage reads it.

| Stage | The verdicts about what it writes |
|---|---|
| `$thasmorato-skills:tm-prd` | `brief → prd` |
| `$thasmorato-skills:tm-hld` | `prd → hld` |
| `$thasmorato-skills:tm-components` | `hld → components` |
| `$thasmorato-skills:tm-decompose` | `prd → features` |
| `$thasmorato-skills:tm-fdd <feature>` | `features → fdd`, `hld → fdd` and `scope → criteria`, for this feature |
| `$thasmorato-skills:tm-tickets <feature>` | `.scratch/<feature>/tickets-validation.md` |

A pair's verdict is a file of `docs/validation/` whose frontmatter `pair:` is that pair. With several for one pair, read the ones that name this effort or this feature, and of those the one with the highest `run`.

1. **No verdict, or no document yet:** the stage runs as written.
2. **`status: dirty`:** revise against it, without asking whether to. The open findings are the amendment's input: pass the verdict's path to the writer, which fixes each finding in the document or answers it with a `> Decided:` that says why the text stands. Nothing else in the document is rewritten. The report lists each finding with what was done about it, and the closing names the validator's command for the pair.
3. **`status: clean`:** the verdict asks for nothing. When the stage's source has something new (another effort, or a change `--since` lists, below), it runs as written. Otherwise say the document is clean and that `$thasmorato-skills:tm-doc-validate` offers its approval: a document is not rewritten because its command was typed.
4. **The document changed after the verdict:** `node "<plugin root>/agent-references/scripts/validated-state.mjs" --since <verdict file> <document>` lists the parts that changed. A finding on one of them may be answered already: read the part before fixing it.

Text typed after the command that says what to change is the amendment, and the verdict is read beside it.
