<!--
TEMPLATE: context index (the root CONTEXT.md of a project with more than one context)
Written by the domain-model skill when a glossary is split (its `contexts.md`). A project with one
context has no index: its root CONTEXT.md is the glossary, from `context.md`.
The table is read by `scripts/glossary.mjs`: keep its heading and its three columns.
- Glossary: the file, in backticks, from this root. One that lives in another repository is a URL or
  a path that leaves this root, and is edited there.
- Covers: feature slugs, and folders written with a closing slash, each in backticks.
`## Terms` holds only what every context means the same way. Delete it when there is none.
-->

# Glossaries: <project>

> This project speaks more than one language. Read the glossary of the context your work is in: the row whose **Covers** names the feature or the folder. Work no row covers reads them all. A term of another context is written with that context's name before it.

## Contexts
| Context | Glossary | Covers |
|---|---|---|
| <Context> | `<docs/<area>/CONTEXT.md>` | `<feature slug>`, `<folder/>` |

## Terms
| Term | Definition |
|---|---|
| <Term every context shares> | <Canonical meaning> |
