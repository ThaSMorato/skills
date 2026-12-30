> Part of the `domain-model` skill (see `SKILL.md`). Read when one word means two things in one project, or when the root `CONTEXT.md` is an index of glossaries.

# More than one context
A **context** is a part of the product with a vocabulary of its own. One glossary serves a project until two groups use one word in two ways and both are right ("refund" for the product team and for finance). The sign is the prefix: terms carry their owner's name to stay apart (`billing refund`, `support refund`) and the prefixes keep growing. Split then, and not before: a second glossary costs every stage a choice.

## Which glossary applies
`node "${CLAUDE_PLUGIN_ROOT}/scripts/glossary.mjs" <feature slug or path>` prints the glossaries to read for a piece of work, in reading order, and under `missing` each file the index names and the disk does not hold. With one context it prints the root `CONTEXT.md`. With several, the root `CONTEXT.md` is the **index of glossaries**, and the script reads its `## Contexts` table: the rows whose **Covers** names the feature or the folder. Work no row covers reads every glossary: say so, and offer the row.

- A stage told to read `CONTEXT.md` reads what the script prints.
- A term resolves in the glossary of the context the conversation is in. One word in two contexts is two entries, one in each glossary, and neither carries a prefix.
- A term of another context is written with that context's name the first time a document uses it ("a Payments refund").
- What every context means the same way stays in the index's `## Terms`. Keep it short: no context may redefine a term that lands there.

## Splitting a glossary
1. Name the contexts with the owner, and what each covers: feature slugs of `docs/features/README.md`, and folders of the code.
2. Give each a file (`docs/<area>/CONTEXT.md`, from `${CLAUDE_PLUGIN_ROOT}/templates/context.md`) and move each term to the context that owns it, with both descriptions when it is load-bearing. A term two contexts use differently is written in both, each with its own meaning.
3. Rewrite the root `CONTEXT.md` from `${CLAUDE_PLUGIN_ROOT}/templates/context-index.md`, one row per context.
4. Run the script with no argument. **Done when** `missing` is empty, and every term of the old glossary is in one context's glossary, in several on purpose, or in the index's `## Terms`.

## A context that lives in another repository
Its row's **Glossary** is a URL, or a path that leaves this root: the script names it and does not look for it. This repository reads that glossary and never edits it. A term to change there is a request to its owner, written in the report.
