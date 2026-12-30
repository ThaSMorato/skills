---
name: tm-prd
description: Write the PRD from the requirements brief (.scratch/<effort>/brief.md).
argument-hint: "(optional) the effort slug, or a path to the brief"
disable-model-invocation: true
---

Call the Agent tool with `prd-writer` to write or amend the PRD, `docs/product/prd.md`, and to write this effort's scope, `.scratch/<effort>/scope.md`, from the effort's requirements brief (`.scratch/<effort>/brief.md`, or the path given). The PRD is living (the whole system); the scope holds what is this effort's alone: the requirements it adds, changes or removes, its first milestone and its product acceptance criteria. When the brief says `Level: feature`, the PRD is the feature's, `docs/features/<feature>/prd.md`: pass the agent the feature, the index row the brief's title matches, and ask which when none or several match. The effort is the slug `/tm-interview` gave this work, the folder under `.scratch/`: take it from the argument, or use the only `.scratch/*/brief.md` there is; with more than one and no argument, ask which.

> Call the Skill tool with `thasmorato-skills:asking` before you report or ask.

Before writing, read `${CLAUDE_PLUGIN_ROOT}/skills/doc-validate/reentry.md`: a verdict may be waiting.

If the brief doesn't exist, tell the user to run `/tm-interview` first instead of delegating.

After the agent returns, show a short summary: which sections were filled or amended, which optional sections were pruned, the scope (requirements by change, the first milestone, the product criteria), and any `> Needs Input` markers (these block approval) and every `> Assumed:` marker, grouped, for the user to confirm or correct. Don't edit the PRD yourself; if changes are needed, re-run the agent with the correction. The one edit you make directly is rewriting a confirmed `> Assumed:` as `> Decided:` (the `asking` skill §5).

**A decision map the PRD has to honor:** when `.scratch/<effort>/decision-map.md` exists, run `node "${CLAUDE_PLUGIN_ROOT}/scripts/decision-map.mjs" uncited --effort <effort> --in docs/product/prd.md` (the feature's `prd.md` at `Level: feature`). Each decision it prints is one the PRD names nowhere: re-run the agent with the list, until it prints none.

**Decisions the amendment changed**: when the agent's return lists any, Read `${CLAUDE_PLUGIN_ROOT}/skills/doc-validate/changed-decisions.md` and follow its hand-off.
