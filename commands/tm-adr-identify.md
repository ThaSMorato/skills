---
name: tm-adr-identify
description: Sweep the design docs (HLD/FDD/boundaries) for architectural decisions that merit an ADR, proposing Potential ADRs.
argument-hint: "(optional) modules/paths to focus on, --brownfield to analyze the codebase and git history, or --review to read the accepted ADRs against the bar and the code"
disable-model-invocation: true
---

Call the Agent tool with `adr-analyzer` to sweep the design docs for ADR-worthy decisions and write Potential ADRs under `docs/adr/potential/`. Focus: $ARGUMENTS

If neither `docs/architecture/hld.md` nor `docs/features/*/fdd.md` exists (and this isn't a `--brownfield` run), tell the user to run `/tm-hld` or `/tm-fdd` first.

After the agent returns, show a short summary: the Potential ADRs found (each with what cleared the bar), which came from re-examining the brief's recorded decisions, and any `> Needs Input`.

Then ask the user which to formalize with `/tm-adr-generate`. For the ones they reject, set `state: rejected` in the Potential's frontmatter with a one-line reason: a rejection that is not recorded gets re-proposed on the next sweep, and the sweep stops being trusted.

## With `--review`
The agent reads every accepted ADR against the bar and against the code, and writes `docs/validation/adr-review.md` (`${CLAUDE_PLUGIN_ROOT}/skills/domain-model/adr-review.md`). No ADR file is touched by it.

After it returns, show the table, then ask one structured choice per row that is not `keep`: accept the proposal, decline it (with the reason), or decide later. On **accept**:

- `leaves`: set `status: deprecated` and `moved-to` (the document and the anchor the content goes to) in the ADR's frontmatter. The content itself is written by the stage the row names, with the ADR as its source: that stage is the next command.
- `split`: the ADR is amended through `/tm-adr-propose`, in the owner's words for what stays; the rule that leaves goes as in `leaves`.
- `drifted`: set `status: superseded` with `superseded-by`, or `status: deprecated`, and add the evidence under the ADR's last section.

Record every answer in the row's **Owner** cell. Then `/tm-adr-link` repairs the graph. Close on the next command, per the hand-off: the first stage an accepted row names.
