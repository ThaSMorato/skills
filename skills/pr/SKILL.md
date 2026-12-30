---
name: pr
description: 'Write the body of a pull request from what the work left on disk: a summary drawn as the smallest view that explains the change, evidence that it works (before and after), and how dangerous the merge is (one-way or two-way door, blast radius). Use after /tm-tidy (or /tm-review) when a ticket is ready to merge.'
disable-model-invocation: true
user-invocable: false
---

> Read by path, not loaded: `${CLAUDE_PLUGIN_ROOT}` in this file is the plugin root, the folder that holds the `skills/` this file is in.

A reviewer decides in minutes whether to trust a change. A PR body that retells the commits spends those minutes on what the diff already says. This one answers three questions instead: **what changed** (as a picture), **how do we know it works** (as evidence), and **what happens if it is wrong** (as danger). Skip any preamble; every sentence answers one of the three.

## Preflight
Opening the pull request is the first effect outside this machine, and each check below fails it, or makes it wrong, after the fact. Run them all before writing the body, then report the ones that fail together, each with what fixes it:
- **Blockers and branch:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/blocker-state.mjs" <ticket file>`. The branch is not the base, it is pushed and in step with its remote, and every blocker is `merged` or `done`. A blocker `in review` means this pull request stacks: its base is that blocker's branch, not the trunk.
- **Signing:** when the repo signs commits (`git config commit.gpgsign`, or a rule in the guidelines), every commit on the branch is signed: `git log --format='%h %G?' <fixed-point>..HEAD`, where `N` is unsigned.
- **Host and tracker auth:** `gh auth status` (or the host's own CLI), and the tracker's CLI when the ticket has a `Tracker:` id.
- **The tracker id:** the ticket's `Tracker:` line. `none (local only)` is an answer; a missing line is a question.
- **Acceptance is current:** the acceptance record is newer than the last change to production code (Sources says how to tell).
- **A change after the review:** a commit to production code after the review file was written, other than the `tidy/` ones (they have their own review), gets a second `/tm-review` pass or a skip the owner states, which the body records under Review.
- **A visible change in the Direct gear:** when the diff adds a `> Decided (supersedes …)` marker that changes what the user sees (a screen, a message, an output format, an API response) and no acceptance record checks it, the work outgrew Direct. Ask before writing the body, with two options: the owner runs `/tm-acceptance` and the ticket's acceptance criteria are rewritten to match the decision (recommended), or the pull request opens as it is, with the change named under Merge danger.
- **A file the branch did not touch:** a file in the diff against the base that no commit on the branch changed is the base moving underneath. Offer to merge the base again, or to leave the file to its own pull request. A merge on this branch that resolved a conflict owes the steps of `${CLAUDE_PLUGIN_ROOT}/skills/implement/after-merge.md`: name the ones not done.
- **The repo's own obligations:** the pull request template (`.github/pull_request_template.md` and its kin), a changelog entry, a rule in `CONTRIBUTING` or the guidelines: the body fills them.

Committing and pushing stay with the owner: this stage checks that both are done and does neither.

## Sources
Read, do not recall:
- the diff: `git diff <fixed-point>...HEAD`, from the review file's `fixed_point` when none was given;
- the ticket (acceptance criteria, `Type`), the plan and its `progress.md` (the test results per SI, the **Not verified** list), and every `## Flagged for the owner` an unattended run left in it or in the review file;
- the acceptance record, `.scratch/<feature-slug>/acceptance/<NN>-<slug>.md`: its screenshots are the evidence, and when production code (anything outside the tests and `docs/`) changed after its `verified_at`, say it is stale and offer `/tm-acceptance` again;
- the review file under `.scratch/<feature-slug>/reviews/`: lenses run, findings and their verdicts;
- the `trim/` and `tidy/` files, when they exist: which commits are structural;
- for `Type: bugfix`, the diagnosis: its `loop`, the hypothesis that held, the seam gaps;
- for consumers of what changed: `docs/architecture/components.md`, the review's contract-compatibility findings, and, when dependencies changed, the blast radius in `docs/analysis/dependencies.md`.

Use the glossary's terms (`CONTEXT.md`), and resolve every id as the `asking` skill says: a reviewer does not have the ticket open.

## The body

```markdown
<flagged for the owner, when anything is: first, each with its evidence>

## Summary
<one sentence of why: the problem or the acceptance criterion this change answers, in domain words>
<one or two sentences: what the change does, in domain words>

<the smallest view that makes it clear>

<details><summary>Reading map</summary>

<every changed file once by role, the links between them, the reading order>

</details>

## Evidence
- **Before:** <failing test, error output, or screenshot>
  **After:** <the same test passing, the corrected output, or the new screenshot>

<not verified, when anything is>

## Merge danger
**Door:** <one-way | two-way>: <why>
**Blast radius:** <one word>: <who or what is affected if it is wrong>
**Review attention:** <close | normal | light>: <why>
**Reverted decisions:** <each reason the code stated that this change removes or contradicts, and what replaces it; omit when none>

## Decisions that change the request
<each decision this work recorded that changes what was asked: the decision, who made it, and what the request said before; `none` when there is none>

## Review
<lenses run; findings fixed; findings accepted, each with why; pre-existing ones noted as not this PR's; anything found while writing, not reviewed>

Closes <ticket id: title> (`<NN>-<slug>`)
```

The `Closes` line carries the slug: it is how `blocker-state.mjs` finds this pull request from a ticket that waits on it.

### Summary
Open with one sentence of why: the problem or the acceptance criterion the change answers, in domain words, before what it does. A reviewer who knows the why reads the diff as an answer; one who does not reads it as a puzzle.

Call the Skill tool with `thasmorato-skills:visuals` and pick the smallest view: a diff sketch of the call tree, the component tree or the file tree when the point is what moved; pseudocode when it is logic; a sequence diagram when it is an interaction. One view usually; two when one cannot carry it. Name the structural commits (from `trim/` and `tidy/`) apart from the behavioral ones, so the reviewer can read them separately.

**Done when** someone who has not read the ticket can say what the change does from the summary alone.

### Reading map
`node "${CLAUDE_PLUGIN_ROOT}/scripts/change-map.mjs" --base <fixed-point> --head HEAD` prints every changed file exactly once (with its kind, and whether it is only skimmed: a lockfile, a generated file, a pure rename), the links between the changed files, and a reading order, each file after the files it depends on. Group the files by role (contract, domain, adapters and callers, entry or UI, tests), draw only the script's links as a Mermaid `flowchart`, and number the reading order. It goes inside the `<details>`: the summary stays short, and the reviewer who wants the whole shape opens it.

**Done when** every file of the script's list is in the map once and every link drawn is one the script printed.

### Evidence
Concrete proof, as a before and an after, strongest first:
- **A screenshot** when the change is visual and the environment can take one (a browser tool): the strongest evidence there is.
- **A test run**: the test that was red before and is green now, named by path, with its steps as short pseudocode (`given a cart with an expired coupon, when checking out, then the total ignores it`). For a bugfix, the diagnosis `loop`, red on the original scenario before and green after.
- **Output**: a command and what it printed, before and after.

Everything in the plan's **Not verified** list, and every diagnosis seam gap, goes here by name. A PR that hides what was not checked borrows trust it has not earned.

**Done when** every acceptance criterion has a line of evidence or is named as not verified.

### Merge danger
- **Door.** A **two-way door** can be walked back by reverting the commit: code behind an interface, a refactor, a feature behind a flag. A **one-way door** cannot: a schema migration that drops or rewrites data, a deleted record or file, a published API, event or message format others consume, a call to an external system that acts (sends, charges, deletes), a public URL or identifier, and a change that starts storing what a user writes (a new table, column or upload): once users write into it, reverting deletes what they wrote or leaves it orphaned. Say which, and which part makes it so.
- **Blast radius.** One word (`local`, `module`, `service`, `consumers`, `users`, `data`, `privacy`, `security`, `money`), then what breaks if the change is wrong: the consumers of a changed contract, the screens a layout change reaches (and their mobile and dark variants), the jobs that read a changed table. Consider every way it can spread, not only the intended one.

- **Review attention.** Where the owner's review spends its minutes. A one-way door is always `close`, and so is a radius of `data`, `privacy`, `security` or `money`. A two-way door with a `local` or `module` radius is `light`; anything else is `normal`. A changed file under a `Risk paths` entry of the guidelines raises it one level. The attention orders the review; it is never a reason to skip the owner's review.

**Done when** the door names its reason, the blast radius names who is affected, and the attention follows from both.

### Decisions that change the request
Required, even when it says `none`. Read the `> Decided` markers in the ticket, the node map, the plan and the documents the diff edits, and list each one that changes what the request asked for (a criterion dropped or rewritten, a behavior the owner chose differently, a `supersedes`). A reviewer who approves the diff approves the request as changed, and should see the change rather than infer it.

### Review
The lenses `/tm-review` ran and what became of their findings. A defect you see while writing the body, that no lens raised, goes here as `found while writing, not reviewed`, with where it is, and names `/tm-review` for it: never fix it here, never leave it out.

## Output
Write the body to `.scratch/<feature-slug>/prs/<NN>-<slug>.md`, one file per ticket. The body is the pull request's text, so it carries no frontmatter; beside it, write `.scratch/<feature-slug>/prs/<NN>-<slug>.record.md`:

```markdown
---
kind: pr
plugin_version: <the "version" in ${CLAUDE_PLUGIN_ROOT}/.claude-plugin/plugin.json>
model: <the model id your harness reports for this session; `unknown` when it does not say>
harness: <claude-code | codex>
instructions: [<every value the project instructions already in your context ask this field to list, exactly as written; [] when none does; never open a file to find one>]
slug: <NN>-<slug>
url: <the pull request's URL, or `not opened`>
door: <one-way | two-way>
blast_radius: <one word>
review_attention: <close | normal | light>
ci_red_after_open: pending | true | false
---
```

`ci_red_after_open` stays `pending` until CI has run on the opened pull request. On a later run of this stage (the owner runs it again after CI), read the first CI run that started after the pull request opened (`gh pr view <url> --json createdAt,headRefName`, then `gh run list --branch <head> --json createdAt,conclusion,status`): `true` when it failed, `false` when it passed, still `pending` while it runs. It is how `/tm-retro` measures what reached CI broken.

 Opening the pull request is outward-facing and the owner's call: show the body, and only when the owner asks, open it with the platform's CLI from that file (for GitHub, `gh pr create --body-file .scratch/<feature-slug>/prs/<NN>-<slug>.md`). When `gh pr view` finds a pull request already open for the branch, offer to update its body instead (`gh pr edit <number> --body-file .scratch/<feature-slug>/prs/<NN>-<slug>.md`), never a second pull request.

## Postflight
After the body is written, and again after the pull request opens:
- **Sibling placeholders:** a placeholder this ticket was meant to fill, elsewhere (a `TODO(<NN>)`, a stub, a "see ticket <NN>" line in another ticket, a follow-up), is now filled or stale; list each by path.
- **Tracker fields:** when there is a tracker, the fields it expects for a pull request (status, the linked pull request, the reviewer): say what to set, and set only what a standing answer lists.
- **The remaining tickets:** each ticket of the feature not yet merged, as `<NN>-<slug>` with its title, and what merging this one unblocks for it.
