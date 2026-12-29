> Part of the `change-review` skill (see `references/skills/change-review/index.md`), read with `--second-opinion`, and once a review is closed.

# The second opinion

## With `--second-opinion`
**Second opinion.** With `--second-opinion`, this run is the second review of a change, in the harness that did not write it, as step 8 of the first review offered. It writes its own file, `.scratch/<feature-slug>/reviews/<NN>-<slug>.second-opinion.md`, with `opinion: second`, and leaves the first review as it is. Until the verifier returns, no lens receives the first review, and you do not read it either: a lens shown the first findings confirms them instead of looking. After the verifier, read the first review and count `not_in_first`: the confirmed findings with no finding there at the same location for the same rule. That count is what the second opinion earned, and `$thasmorato-skills:tm-flow-report` reads it per author × reviewer pair. Its findings are reported, chosen and fixed as in step 7.

## After the review is closed
Once the review is closed, decide whether the change gets a second review in the other harness. A model reviewing its own work shares its blind spots; the harness that did not write the change does not. The author is the `harness` of the ticket's `progress.md`; this review's harness is the one you run in.

- **This review already ran in the other harness** (yours is not the author's), or this run is itself `--second-opinion`: there is nothing to offer.
- **The same harness as the author:** run `node "references/scripts/second-opinion.mjs" --diff <the diff file> --guidelines docs/guidelines.md`. It counts the changed lines and matches the files against the risk paths: auth, billing, migrations, infra and `.sql`, plus the `Risk paths` the project's guidelines list. On `suggest: false`, say it is skipped and why, with the reason it printed. On `suggest: true`, name the command for the owner to run in the other harness, with its reasons: `$thasmorato-skills:tm-review <fixed point> --second-opinion` in Codex, started with `codex -p tm-review` so the session is read-only, or `$thasmorato-skills:tm-review <fixed point> --second-opinion` in Claude Code. Never run it yourself: switching harness is the owner's.
- **No `progress.md`, or one without `harness`:** the author is unknown. Say so, and offer the second opinion when the script suggests it.
