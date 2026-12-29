> Part of the `change-review` skill (see `references/skills/change-review/index.md`), read when the review file is written.

# The review file
Record the fixed point, the lenses that ran, and the lenses that were skipped and why:

```markdown
---
kind: review
plugin_version: 0.7.3
model: <the model id your harness reports for this session; `unknown` when it does not say>
harness: <claude-code | codex>
instructions: [<every value the project instructions already in your context ask this field to list, exactly as written; [] when none does; never open a file to find one>]
slug: <NN>-<slug>
opinion: first | second
not_in_first: <confirmed findings the first review does not have>
fixed_point: <ref>
mode: committed | worktree
run: <1 on the first review of this ticket; +1 on every re-run>
reviewed_head: <`git rev-parse HEAD` when the diff was computed>
late: <findings on lines the delta since the round before did not touch; 0 on run 1>
lenses_run: [quality, tests, security, spec, standards, architecture, data, docs, ui]
lenses_skipped: [<lens>: <reason>]
findings: <count>
by_severity: {critical: <n>, high: <n>, medium: <n>, low: <n>}
by_lens: {quality: <n>, tests: <n>, security: <n>, spec: <n>, standards: <n>, architecture: <n>, data: <n>, docs: <n>, ui: <n>}
rules_wanted: <findings that carry `No written standard`>
---
```

`not_in_first` is written only by a second opinion, after the verifier. The severity keys stay in English whatever language the headings are in. In `by_lens`, a finding raised by two lenses counts once for each, so the lens counts can sum to more than `findings`; that overlap is itself worth seeing. These counts are how `$thasmorato-skills:tm-retro` tells which lens earns its cost on this project, and a lens that is attributed nowhere cannot be judged.

## Rules this review wanted and could not find
After the findings, the file carries this section: one line per finding of the standards lens that carries `No written standard`, with the rule it wanted, `mechanical` or `judgement`, and the finding it came from. Write the heading with `none` under it when there is none. Show the section in the report too: `$thasmorato-skills:tm-retro` counts a rule wanted in two or more tickets as a standard to write.
