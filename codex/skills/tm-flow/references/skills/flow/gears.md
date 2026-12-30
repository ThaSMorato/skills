> Part of the `flow` skill (see `references/skills/flow/index.md`). Read to size a piece of work, for a brownfield project, and for the checks that go stale.

## Then size the work, and pick the shortest path that fits
**Before proposing any stage, decide how big this is.** The full chain exists for work whose shape is genuinely unknown. Run it on a two-hour change and it does not merely cost more; it *manufactures* scope, because every template of the chain is a completeness contract, and a completeness contract applied to a small task gets filled with invented content. The machine that makes omission detectable is the same machine that produces bulk.

| Gear | When | Path |
|---|---|---|
| **Full** | a new product, or an epic whose structure is unknown | everything: the documents, then the tickets |
| **Feature** | a feature inside a product that already has a PRD, HLD and component map | `$thasmorato-skills:tm-fdd` → `$thasmorato-skills:tm-tickets` → the per-ticket loop |
| **Small** | one seam, no architectural question, fits in a ticket or two | write the ticket(s) and `request-trace.md` (the format is in `$thasmorato-skills:tm-tickets`, step 4), then straight to `$thasmorato-skills:tm-design` → `$thasmorato-skills:tm-plan` → `$thasmorato-skills:tm-plan-validate` → `$thasmorato-skills:tm-implement` → `$thasmorato-skills:tm-review` → `$thasmorato-skills:tm-acceptance`, no FDD |
| **Direct** | a fix or a change whose shape is already obvious | no stage at all: say so, and when the owner asked for the change, make it in this session (`references/skills/flow/direct.md`). A cleanup of existing, tested code is `$thasmorato-skills:tm-tidy <path>`. When a decision changes what the user sees, `$thasmorato-skills:tm-pr` asks for `$thasmorato-skills:tm-acceptance` before opening |

**A change of a decision a document already holds** is none of these gears. It enters by `$thasmorato-skills:tm-change "<the new decision>"`, which shows every place the old one is written before any stage reopens.

**Say which gear you chose and why, and confirm it** before running anything. Choosing a gear is a decision the user should get to overrule in either direction, and it is far cheaper to move up a gear after discovering a real design question than to unwind a week of documents produced for a small task. The gear is its own question, never folded into one about the work. **Ask the gear again** when the work outgrows it: a second seam, a contract change, a new dependency edge, a `> Decided (supersedes …)` that changes what the user sees. The stage that notices says so and names the gear it fits now; moving up is the owner's call.

**Record the choice where a later scan can see it.** When a ticket is written without an FDD, its `Source` says so (`direct (small gear, no FDD): single seam, no contract change`) so the scan can tell a deliberate skip from a missing document. An unrecorded skip reads exactly like an omission, and the next run will offer to fill it.

**Record the gear itself, too.** Every ticket carries it in its frontmatter's `gear` field (the small gear's ticket too, with its `type` and `acs`), and `$thasmorato-skills:tm-plan` copies it into the plan's frontmatter, because the stages after it run standalone and cannot ask this command. It is also what lets `$thasmorato-skills:tm-retro` measure each gear separately, and tell whether the gear chosen matched the size the work turned out to be.

The instinct to reach for the full chain on everything is the same instinct Shape Up's *appetite* corrects: the question is not "what is the complete process?", it is "how much process does this problem deserve?".

## Brownfield
Detect by objective signal (source files outside `docs/`, or a git history with commits) and **confirm with the user** rather than deciding alone; getting this wrong changes every stage below.

Brownfield is a **modifier on every stage**, not a prefix. `$thasmorato-skills:tm-analyze` runs first and writes `docs/analysis/system-profile.md`; every later stage reads that file **if it exists** and discovers on its own if it doesn't. The profile accelerates, it never gates. Concretely: `$thasmorato-skills:tm-interview` asks what cannot change, `$thasmorato-skills:tm-prd` states whether requirements are the delta or the whole system, `$thasmorato-skills:tm-hld` documents the AS-IS and marks the delta, `$thasmorato-skills:tm-components` measures the real graph, `$thasmorato-skills:tm-boundaries` reports divergence between the contract and the code, `$thasmorato-skills:tm-guidelines` mines real conventions, `$thasmorato-skills:tm-tickets` plans migration sequences, and `$thasmorato-skills:tm-review` holds the diff to the repo's own conventions.

## Checks that go stale on their own
Some artifacts are true when written and drift without anyone touching them. The scan detects that drift and **asks**. It never re-runs a stage on its own, and it asks only in the **Full** and **Feature** gears: in a Small task the interruption costs more than the check, and the warning comes back the next time a larger gear runs.

| Artifact | Stale when | Offer |
|---|---|---|
| `docs/analysis/dependencies.md` | a lockfile in its `lockfiles` changed after `audited_commit` (`git log <audited_commit>..HEAD -- <lockfiles>`), **or** `audited_at` is more than **30 days** old | `$thasmorato-skills:tm-audit-deps` |
| `.claude/skills/testing-guide-<project>/` | a file its `## Provenance` lists (the test init, the rules, a runner's config) changed after the commit it records. A guide without Provenance predates it: offer the update once | `$thasmorato-skills:tm-generate-test-guide` (updates only what changed) |
| `docs/analysis/dependency-graph.md` | a commit by **someone else** landed after `measured_commit` (`git log <measured_commit>..HEAD --format=%ae`, against `git config user.email`). The structure moved in ways no review in this flow saw | `$thasmorato-skills:tm-reconcile` |
| `docs/validation/adr-review.md` | a commit by **someone else** landed after `reviewed_commit`, read the same way. With ADRs and no record, offer it once | `$thasmorato-skills:tm-adr-identify --review` |

Say which signal fired, and what it means. A changed lockfile means the audit describes dependencies the project no longer has. An old date means new advisories may exist against the same lockfile, because dependencies drift when the world changes, not only when the code does. An audit without these fields predates them: report its age as unknown and offer the re-run once.

Offer `$thasmorato-skills:tm-reconcile` only when `docs/architecture/components.md` exists. A project that does not have its structure documents yet has nothing to reconcile against, and a missing artifact is not automatically a gap.
