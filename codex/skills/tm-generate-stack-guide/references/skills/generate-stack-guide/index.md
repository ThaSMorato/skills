---
name: generate-stack-guide
description: Generate a per-technology engineering guide skill (conventions, patterns and gotchas for one language or framework) as a router with lazy-loaded rules. Use when the guidelines router marks a technology as missing. User-invoked.
disable-model-invocation: true
user-invocable: false
---

Produce a **concrete, per-technology guide** at `.claude/skills/<tech>-guide/`. The generic standard lives in the `clean-code`, `code-smells` and `architecture` skills; this generator specializes it to one language or framework.

**Input:** `the text after the skill name` = the technology (`ruby`, `react`, `nestjs`, `go`…). If none is given, list what the repo uses and ask.

The unit is **the technology, not the project**: a Ruby guide serves every Ruby project, and a Ruby + React repo composes two guides rather than needing one impossible combined document. This is also what keeps the guide reusable across the user's repos.

## Phase 1: Choose the source
Ask where the good practices should come from. The generator is only as good as its source, so this is the question that decides the output's quality:

1. **A folder of notes** (markdown, a wiki, a personal knowledge base): the best case: opinionated, already curated, already the user's actual standard.
2. **The existing repo**: mine the conventions in use. Best for brownfield, where the guide's job is to describe what the team already does rather than to import someone else's taste.
3. **Authoritative public sources**: official docs and well-known style guides, fetched now.
4. **A mix**, in a stated precedence order.

Be honest about the limits: options 1 and 2 are the ones this generator does well. If the user has no clean source, say that the guide will be thin and worth seeding by hand, rather than producing something confident and generic.

## Phase 2: Mine
Extract from the chosen source, filtered to the **versions this repo actually uses** (the lockfile's, by `references/skills/ticket-design/library-docs.md`; advice for a newer major is worse than no advice):
- **Conventions:** naming, file and module layout, typing, signatures.
- **Idioms:** the way this ecosystem does the common things, and the way it should not.
- **Error handling and concurrency** as the language expresses them.
- **Framework specifics:** lifecycle, dependency injection, configuration, the escape hatches and when they are legitimate.
- **Gotchas:** the things that are correct-looking and wrong here.
- **Where code goes when a file grows:** where logic leaves a component or a handler, how subcomponents are split, how a test file is divided. `$thasmorato-skills:tm-guardrails` prints these lines when a file passes its size ceiling.
- **Runtime assets:** the files that are not code and are read at runtime (templates, JSON, prompts, schemas), and how the build copies them, since a compiler that emits only code leaves them behind and the app breaks only on the path that loads one. In NestJS, `compilerOptions.assets` in `nest-cli.json`.
- **Configuration:** the one place the environment is read, and the validation that runs at start. In NestJS, `process.env` only inside a `registerAs` factory, consumed as a typed object; any other read is a review finding.
- **Migrations:** the conventions the stack's migration tool needs written down, because generated code does not keep them unless a rule says so: a migration already created is never edited (a new one fixes it), one table per migration, the area as a prefix of its name in a monorepo, and a connection config of its own for the CLI, so migrations and seeds run without starting the app.
- **Security idioms:** the safe way to do the dangerous things in this stack; the `security` skill's catalog is generic on purpose, and the safe idiom is not.
- **The mutation tool** this stack uses (Stryker, mutmut, mutant, go-mutesting, PIT, …), its per-file or incremental mode and its command, for `review-tests` and `$thasmorato-skills:tm-test-audit`; `none` when the ecosystem has none.
- **Component boundaries:** what an independently releasable unit *is* in this ecosystem (a gem, a workspace package, a module, a crate); the `architecture` skill cannot know this.

Where the repo and the external source disagree, the **repo wins** and the divergence is noted; a guide that contradicts the code it governs will be ignored.

## Phase 3: Confirm
Show what you found (the conventions, and anything where the repo and the source disagree) and confirm the calls before writing. This is the only interactive step; get it right here rather than generating twice.

## Phase 4: Generate
Read the `writing-for-agents` skill (`references/skills/writing-for-agents/index.md`) first: the guide is a document every later stage loads, so its description is a pointer that opens with its trigger, and each rule passes that skill's tests for a sentence.

Write a multi-file skill at `.claude/skills/<tech>-guide/`:

```
<tech>-guide/
├── SKILL.md          (~100-150 lines: what this stack is, the non-negotiables,
│                      a quick-reference table, and the routing index below)
├── rules/            (one file per convention area: naming, structure, errors,
│                      async, testing idioms, security idioms, each ~30-60 lines)
└── references/       (external links with what each one answers; version notes)
```

Rules for the generated guide:
- **Router shape, like `code-smells`.** `references/skills/generate-stack-guide/index.md` is a table of what to load when; a rule file is read only when its row matches. The whole point is that a stage pays for the rule it needs.
- **Quote the `description` in the frontmatter.** It is strict YAML, and the description you are about to write is the shape that breaks it: it names trigger phrases, so it carries quotes and often a `Triggers:` label, and an unquoted `: ` reads as a nested mapping and aborts the parse. Use single quotes, since the trigger phrases themselves use double ones. A guide whose frontmatter fails to parse does not load at all, and the failure is a startup warning, not an error at the point of use.
- **Trigger phrases are technology-scoped** (`"<tech> conventions"`, `"writing <tech>"`) so guides compose instead of colliding.
- **Reference sub-files with backticks** (`` `rules/errors.md` ``), never markdown links: links risk eager-loading and break lazy disclosure. Sub-files carry no frontmatter and a one-line back-reference to `references/skills/generate-stack-guide/index.md`.
- **Self-contained.** The generated guide references nothing outside itself and the project. Whatever it took from an external source is **copied in**, not linked as a dependency; the source lives on the machine where generation happened, and the guide has to work without it.
- **Concrete.** Every rule shows the ecosystem's real syntax and names. A rule that would be true of any language belongs in `clean-code`, not here.
- **Reference only**: no workflow or orchestration sections. The process stays in the plugin's stages; this plugs into them.

## Phase 5: Register
Add or update the technology's row in `docs/guidelines.md`'s routing table, with the file patterns that should load this guide. A guide nothing routes to will not be found.

## Constraints
- Only write inside `.claude/skills/<tech>-guide/` and the routing row in `docs/guidelines.md`.
- Don't modify other skills or rules.
- If the technology isn't actually used in this repo, say so and confirm before generating.
