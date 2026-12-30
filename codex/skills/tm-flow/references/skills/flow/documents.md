> Part of the `flow` skill (see `references/skills/flow/index.md`). Read when the documents are what comes next.

## Does it exist, and is it approved?
Presence proves **produced**; the artifact's own `Status:` frontmatter proves **approved**. Read both.

| Artifact | Stage | Command |
|---|---|---|
| `docs/analysis/system-profile.md`, `docs/analysis/architecture.md` | brownfield analysis | `$thasmorato-skills:tm-analyze` |
| `docs/analysis/dependencies.md` | dependency audit | `$thasmorato-skills:tm-audit-deps` |
| `docs/analysis/dependency-graph.md`, `docs/analysis/reconcile.md` | the measured import graph, and the drift since the documents | `$thasmorato-skills:tm-analyze` first, `$thasmorato-skills:tm-reconcile` after |
| `.scratch/<effort>/decision-map.md` | the decisions an effort needs before its PRD: destination, decided, open with their types, fog (`status: open / closed`) | `$thasmorato-skills:tm-decision-map <effort>` |
| `.scratch/<effort>/brief.md` + `CONTEXT.md` | interview | `$thasmorato-skills:tm-interview` |
| `docs/research/*.md` | research (optional) | `$thasmorato-skills:tm-research` |
| `docs/product/prd.md` + `.scratch/<effort>/scope.md` | PRD (living), and this effort's scope: its requirements, first milestone and product criteria | `$thasmorato-skills:tm-prd` |
| `docs/architecture/hld.md` | HLD | `$thasmorato-skills:tm-hld` |
| `docs/architecture/components.md` | component map | `$thasmorato-skills:tm-components` |
| `docs/features/README.md` | the feature index: what the system has, and where each feature's living docs are | `$thasmorato-skills:tm-decompose` |
| `.scratch/<effort>/decomposition.md` | this effort's cut: epics, order, dependencies | `$thasmorato-skills:tm-decompose` |
| `docs/evolutions.md` | findings kept but traced to no requirement; read it when scope is next revisited | `$thasmorato-skills:tm-decompose`, `$thasmorato-skills:tm-retro` append |
| `docs/retro/*.md` | what finished work taught about the process | `$thasmorato-skills:tm-retro` |
| `docs/meta-retro/*.md` | what a working session taught: where the owner corrected, rejected or repeated | `$thasmorato-skills:tm-session-analyze` |
| `docs/features/<feature>/fdd.md`, `README.md` + `.scratch/<effort>/criteria/<feature>.md` | FDD and front page, per feature (living), and this effort's acceptance criteria for it | `$thasmorato-skills:tm-fdd <feature>` |
| `docs/architecture/boundaries.md` | boundary contract | `$thasmorato-skills:tm-boundaries` |
| `docs/adr/*.md`, `docs/adr/potential/*.md` | ADRs (pending ones are `state: proposed`) | `$thasmorato-skills:tm-adr-identify` or `$thasmorato-skills:tm-adr-propose` → `$thasmorato-skills:tm-adr-generate` |
| `docs/guidelines.md`, `.claude/skills/*-guide/` | guidelines router + stack guides | `$thasmorato-skills:tm-guidelines`, `$thasmorato-skills:tm-generate-stack-guide` |
| `docs/validation/steering.md` | whether the repo's instruction files (CLAUDE.md, AGENTS.md, rules, guides, router) agree with each other, `clean` or `dirty` | `$thasmorato-skills:tm-steering-validate` |
| `docs/guardrails.md` | the repo's installed checks (pre-commit, CI, git guard, dependency linter) and how each was proven | `$thasmorato-skills:tm-guardrails` |
| `docs/analysis/test-audit.md` | the whole suite's audit: tests missing, tests carried for nothing, surviving mutants | `$thasmorato-skills:tm-test-audit <path>` |
| `docs/declined.md` | proposals the owner turned down for a lasting reason, read before `$thasmorato-skills:tm-tidy`, `$thasmorato-skills:tm-trim` and `$thasmorato-skills:tm-review` propose again | `$thasmorato-skills:tm-tidy`, `$thasmorato-skills:tm-trim`, `$thasmorato-skills:tm-review` (append-only) |
| `.scratch/<feature>/prototypes/*.md` | design questions answered with throwaway code: the question, the answer, the decision-bearing snippet | `$thasmorato-skills:tm-prototype` |
| `docs/questionnaires/*.md` | questions sent to someone outside the conversation, and their answers (`status: sent / answered / partial`) | `$thasmorato-skills:tm-questionnaire` |
| `docs/validation/*.md` | doc validation verdicts | `$thasmorato-skills:tm-doc-validate` |
| `.scratch/<feature>/issues/` | tickets | `$thasmorato-skills:tm-tickets <feature>` |
| `.scratch/<feature>/tickets-validation.md` | the ticket set's verdict, `clean` or `dirty` | `$thasmorato-skills:tm-tickets-validate <feature>` (the owner runs it after `$thasmorato-skills:tm-tickets`) |

**The old layout.** When the project still has a document at a path `$thasmorato-skills:tm-docs-migrate` lists (a PRD or HLD at the root of `docs/`, an FDD folder, a single features file), it predates the living docs: say so, and name `$thasmorato-skills:tm-docs-migrate` for the owner to run before any stage that writes a document.

**A missing artifact is not automatically a gap.** Before reporting one as missing, check whether a ticket's `Source` records it as a deliberate skip: small work legitimately has no FDD. Report a skip as a skip; offering to generate a document the user consciously declined is how a coordinator teaches people to stop reading it.

## The order of the document stages
1. `$thasmorato-skills:tm-analyze` (+ `$thasmorato-skills:tm-audit-deps`) if brownfield, then `$thasmorato-skills:tm-guidelines` + `$thasmorato-skills:tm-generate-stack-guide <tech>` per technology right away, since the stack is already in the repo, and `$thasmorato-skills:tm-guardrails` when the repo has no pre-commit hook or CI running its checks.
2. When the effort does not fit one session and its path is not clear yet (the questions themselves are unknown, each answer changes the next), `$thasmorato-skills:tm-decision-map <effort>` first, one decision per session, until it closes. Otherwise straight to `$thasmorato-skills:tm-interview` → brief + glossary + inline ADRs. **GATE (ambiguity):** every required section filled, and the user confirms the shared understanding.
3. Optional `$thasmorato-skills:tm-research` for open technical questions.
4. `$thasmorato-skills:tm-prd` → `$thasmorato-skills:tm-doc-validate brief prd`. **GATE (strong):** a wrong PRD contaminates everything below.
5. `$thasmorato-skills:tm-hld` (+ `$thasmorato-skills:tm-c4-generate` for C1/C2) → `$thasmorato-skills:tm-doc-validate prd hld`. **GATE (strong).** In greenfield, this is where the stack is decided: propose `$thasmorato-skills:tm-guidelines` + `$thasmorato-skills:tm-generate-stack-guide <tech>` now, before `$thasmorato-skills:tm-components`.
6. `$thasmorato-skills:tm-components` → `$thasmorato-skills:tm-doc-validate hld components` (+ `$thasmorato-skills:tm-c4-generate` for the system C3). **GATE (strong):** every FDD below uses these names.
7. `$thasmorato-skills:tm-decompose` → `$thasmorato-skills:tm-doc-validate prd features`. **GATE (medium):** look at uncovered requirements first.
8. `$thasmorato-skills:tm-fdd <feature>` per feature (+ `$thasmorato-skills:tm-mermaid-generate`) → `$thasmorato-skills:tm-doc-validate features fdd`. **GATE (per feature, medium).** Independent features can be specced in parallel.
9. `$thasmorato-skills:tm-boundaries`. **GATE (strong):** every ticket below is sliced against this. Then `$thasmorato-skills:tm-guardrails` (its dependency-linter item) can turn the contract into forbidden imports that fail the build.
10. `$thasmorato-skills:tm-adr-identify` → confirm → `$thasmorato-skills:tm-adr-generate` → `$thasmorato-skills:tm-adr-link`. The sweep runs here, once the design docs of the effort exist. One decision goes through `$thasmorato-skills:tm-adr-propose` instead: the one the owner announces on its own ("adopt X"), before anything is planned on it, and the one a later amendment changed, when its record asks for an ADR.
11. Propose `$thasmorato-skills:tm-guidelines` again only if the FDDs or ADRs brought in a technology its stack table does not list.

**Two architecture beats, deliberately apart.** `$thasmorato-skills:tm-components` runs **before** the FDDs so every feature spec shares one vocabulary; `$thasmorato-skills:tm-boundaries` runs **after** them, because the axes of change a boundary separates are only knowable once the features are specced. Reversing the first would make the map a reconciliation of N contradictory carve-ups; moving the second earlier would make it a guess.

**The guides come before both.** `$thasmorato-skills:tm-components` and `$thasmorato-skills:tm-boundaries` both have to know what a component *is* in this ecosystem (a Rails engine, an Nx package, a Go module) and that is written in the stack guide, not in the abstract principle. So the guides are generated as soon as the stack is known: after `$thasmorato-skills:tm-analyze` in brownfield, after `$thasmorato-skills:tm-hld` in greenfield. Generated last, they reach the code stages but miss the two stages that draw the structure.
