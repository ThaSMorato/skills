> Part of the `flow` skill (see `SKILL.md`). Read when the documents are what comes next.

## Does it exist, and is it approved?
Presence proves **produced**; the artifact's own `Status:` frontmatter proves **approved**. Read both.

| Artifact | Stage | Command |
|---|---|---|
| `docs/analysis/system-profile.md`, `docs/analysis/architecture.md` | brownfield analysis | `/tm-analyze` |
| `docs/analysis/dependencies.md` | dependency audit | `/tm-audit-deps` |
| `docs/analysis/dependency-graph.md`, `docs/analysis/reconcile.md` | the measured import graph, and the drift since the documents | `/tm-analyze` first, `/tm-reconcile` after |
| `.scratch/<effort>/decision-map.md` | the decisions an effort needs before its PRD: destination, decided, open with their types, fog (`status: open / closed`) | `/tm-decision-map <effort>` |
| `.scratch/<effort>/brief.md` + `CONTEXT.md` | interview | `/tm-interview` |
| `docs/research/*.md` | research (optional) | `/tm-research` |
| `docs/product/prd.md` + `.scratch/<effort>/scope.md` | PRD (living), and this effort's scope: its requirements, first milestone and product criteria | `/tm-prd` |
| `docs/architecture/hld.md` | HLD | `/tm-hld` |
| `docs/architecture/components.md` | component map | `/tm-components` |
| `docs/features/README.md` | the feature index: what the system has, and where each feature's living docs are | `/tm-decompose` |
| `.scratch/<effort>/decomposition.md` | this effort's cut: epics, order, dependencies | `/tm-decompose` |
| `docs/evolutions.md` | findings kept but traced to no requirement; read it when scope is next revisited | `/tm-decompose`, `/tm-retro` append |
| `docs/retro/*.md` | what finished work taught about the process | `/tm-retro` |
| `docs/meta-retro/*.md` | what a working session taught: where the owner corrected, rejected or repeated | `/tm-session-analyze` |
| `docs/features/<feature>/fdd.md`, `README.md` + `.scratch/<effort>/criteria/<feature>.md` | FDD and front page, per feature (living), and this effort's acceptance criteria for it | `/tm-fdd <feature>` |
| `docs/architecture/boundaries.md` | boundary contract | `/tm-boundaries` |
| `docs/adr/*.md`, `docs/adr/potential/*.md` | ADRs (pending ones are `state: proposed`) | `/tm-adr-identify` or `/tm-adr-propose` → `/tm-adr-generate` |
| `docs/guidelines.md`, `.claude/skills/*-guide/` | guidelines router + stack guides | `/tm-guidelines`, `/tm-generate-stack-guide` |
| `docs/validation/steering.md` | whether the repo's instruction files (CLAUDE.md, AGENTS.md, rules, guides, router) agree with each other, `clean` or `dirty` | `/tm-steering-validate` |
| `docs/guardrails.md` | the repo's installed checks (pre-commit, CI, git guard, dependency linter) and how each was proven | `/tm-guardrails` |
| `docs/analysis/test-audit.md` | the whole suite's audit: tests missing, tests carried for nothing, surviving mutants | `/tm-test-audit <path>` |
| `docs/declined.md` | proposals the owner turned down for a lasting reason, read before `/tm-tidy`, `/tm-trim` and `/tm-review` propose again | `/tm-tidy`, `/tm-trim`, `/tm-review` (append-only) |
| `.scratch/<feature>/prototypes/*.md` | design questions answered with throwaway code: the question, the answer, the decision-bearing snippet | `/tm-prototype` |
| `docs/questionnaires/*.md` | questions sent to someone outside the conversation, and their answers (`status: sent / answered / partial`) | `/tm-questionnaire` |
| `docs/validation/*.md` | doc validation verdicts | `/tm-doc-validate` |
| `.scratch/<feature>/issues/` | tickets | `/tm-tickets <feature>` |
| `.scratch/<feature>/tickets-validation.md` | the ticket set's verdict, `clean` or `dirty` | `/tm-tickets-validate <feature>` (the owner runs it after `/tm-tickets`) |

**The old layout.** When the project still has a document at a path `/tm-docs-migrate` lists (a PRD or HLD at the root of `docs/`, an FDD folder, a single features file), it predates the living docs: say so, and name `/tm-docs-migrate` for the owner to run before any stage that writes a document.

**A missing artifact is not automatically a gap.** Before reporting one as missing, check whether a ticket's `Source` records it as a deliberate skip: small work legitimately has no FDD. Report a skip as a skip; offering to generate a document the user consciously declined is how a coordinator teaches people to stop reading it.

## The order of the document stages
1. `/tm-analyze` (+ `/tm-audit-deps`) if brownfield, then `/tm-guidelines` + `/tm-generate-stack-guide <tech>` per technology right away, since the stack is already in the repo, and `/tm-guardrails` when the repo has no pre-commit hook or CI running its checks.
2. When the effort does not fit one session and its path is not clear yet (the questions themselves are unknown, each answer changes the next), `/tm-decision-map <effort>` first, one decision per session, until it closes. Otherwise straight to `/tm-interview` → brief + glossary + inline ADRs. **GATE (ambiguity):** every required section filled, and the user confirms the shared understanding.
3. Optional `/tm-research` for open technical questions.
4. `/tm-prd` → `/tm-doc-validate brief prd`. **GATE (strong):** a wrong PRD contaminates everything below.
5. `/tm-hld` (+ `/tm-c4-generate` for C1/C2) → `/tm-doc-validate prd hld`. **GATE (strong).** In greenfield, this is where the stack is decided: propose `/tm-guidelines` + `/tm-generate-stack-guide <tech>` now, before `/tm-components`.
6. `/tm-components` → `/tm-doc-validate hld components` (+ `/tm-c4-generate` for the system C3). **GATE (strong):** every FDD below uses these names.
7. `/tm-decompose` → `/tm-doc-validate prd features`. **GATE (medium):** look at uncovered requirements first.
8. `/tm-fdd <feature>` per feature (+ `/tm-mermaid-generate`) → `/tm-doc-validate features fdd`. **GATE (per feature, medium).** Independent features can be specced in parallel.
9. `/tm-boundaries`. **GATE (strong):** every ticket below is sliced against this. Then `/tm-guardrails` (its dependency-linter item) can turn the contract into forbidden imports that fail the build.
10. `/tm-adr-identify` → confirm → `/tm-adr-generate` → `/tm-adr-link`. The sweep runs here, once the design docs of the effort exist. One decision goes through `/tm-adr-propose` instead: the one the owner announces on its own ("adopt X"), before anything is planned on it, and the one a later amendment changed, when its record asks for an ADR.
11. Propose `/tm-guidelines` again only if the FDDs or ADRs brought in a technology its stack table does not list.

**Two architecture beats, deliberately apart.** `/tm-components` runs **before** the FDDs so every feature spec shares one vocabulary; `/tm-boundaries` runs **after** them, because the axes of change a boundary separates are only knowable once the features are specced. Reversing the first would make the map a reconciliation of N contradictory carve-ups; moving the second earlier would make it a guess.

**The guides come before both.** `/tm-components` and `/tm-boundaries` both have to know what a component *is* in this ecosystem (a Rails engine, an Nx package, a Go module) and that is written in the stack guide, not in the abstract principle. So the guides are generated as soon as the stack is known: after `/tm-analyze` in brownfield, after `/tm-hld` in greenfield. Generated last, they reach the code stages but miss the two stages that draw the structure.
