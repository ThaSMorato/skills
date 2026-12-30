> Part of the `guardrails` skill (see `references/skills/guardrails/index.md`). Read at the inventory, when a check fails today, and when proving what was installed.

# What each check costs, examines and blocks

A check is wired once and trusted for years. Three things about it change without anyone looking: how long it takes, how much it examines, and which of its rules the code already obeys. Record all three in `docs/guardrails.md`, in this table:

| Check | Command | Passes | Time | Examined | Runs in |
|---|---|---|---|---|---|
| lint | `npm run lint` | yes | 4.1 s | 212 files | hook (staged), CI |

## Time: the hook has a budget
Run each command twice and record the second run: the first pays for a cold cache. Ask the owner for the pre-commit budget, as one structured choice with **3 seconds** recommended: a hook slower than that gets skipped. Fit the hook to it:

- on the staged files only, where the tool takes a list of files;
- its commands in parallel, where the hook manager can;
- whatever still does not fit goes to CI, and the record says so.

## Examined: a green check that looked at nothing
Record how much each check examined, from its own output: files linted, modules in the graph, tests run. A dependency linter whose config matches no file passes forever. A check that examined **zero** is not proven, whatever its exit code: fix its paths first. Prove every check again after its tool is upgraded: a major version often changes what the config matches.

## A check that fails today
Never wire a failing command in as blocking, and never leave it off. Offer the owner, per check:

1. **Fix it first**, when the failures are few.
2. **Blocking on the staged files only:** the hook runs it on what the commit touches, so the debt stops growing and no commit needs a bypass. The whole-repository run stays in CI, reporting.
3. **Non-blocking:** a CI job that reports without failing, until it is fixed.

## The ratchet: rule by rule
A lint tool rarely fails whole: some of its rules pass today and some do not. Split its config in two sets, **blocking** (the rules with zero findings) and **reporting** (the rest), and record the count of each reporting rule:

| Rule | Findings | Set |
|---|---|---|
| `no-floating-promises` | 14 | reporting |

`$thasmorato-skills:tm-retro` reads the counts and asks the owner when one reached zero: graduate it to blocking? Nothing graduates by itself, and a rule never moves back to reporting to get a commit through.

## The file size check (optional)
`references/skills/guardrails/file-size.sh`, on the staged files: it fails a file over a ceiling of tokens (four bytes each) that the commit made longer, and skips what a tool generates. The owner chooses the ceiling (`FILE_SIZE_MAX_TOKENS` for one run, `MAX_TOKENS` in the copy). Fill its `HOW_TO_SPLIT` lines from the stack guide's **Where code goes when a file grows**, so the message tells the agent what to do with each kind of file, and its `GENERATED` pattern from what this repository generates.
