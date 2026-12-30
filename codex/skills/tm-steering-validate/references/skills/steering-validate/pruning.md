> Part of the `steering-validate` skill (see `references/skills/steering-validate/index.md`). Read when the argument is `prune`.

# Pruning the guides
A guide gains a rule at every retro and loses none. This pass reads the rules already written and proposes which to take out. It proposes; the owner chooses.

## 1. Read rule by rule
Read `docs/guidelines.md`, every stack guide and testing guide it names, and the review standard. A rule is one instruction: a bullet, a table row, a sentence telling the agent what to do.

## 2. Give each rule one reason
The first row that fits, top to bottom:

| Reason | The rule | Proposal |
|---|---|---|
| `stale` | names a file, a tool, a version or a pattern the repo no longer has | delete it |
| `contradicts` | says the opposite of another rule of the same file | keep one: cite both |
| `duplicate` | is written twice in the same file | keep one |
| `no-op` | the agent would do the same without it | delete it |
| `wrong home` | is about process (how to commit, when to ask), not the code the guide covers | move it to the file that owns it |
| `mechanical` | a pattern a linter, a hook or a CI job can see | make it a check |
| `stays` | none of the above | none |

Two rules of different files that contradict or repeat each other are `CT` and `DP`, in `references/skills/steering-validate/index.md`.

`no-op` and `wrong home` are tests of the `writing-for-agents` skill, *The tests for a sentence*: load it and apply them as written there. `mechanical` is defined in `references/skills/retro/environment.md`, *Mechanical or judgement*.

A `mechanical` proposal carries its check: the rule of the repo's own linter that already does it, or the idea of a narrow custom rule, and **how many places break it today**. Search and count: a rule broken in hundreds of places is a migration before it is a check.

## 3. Report
Add to `docs/validation/steering.md`, after the findings, and to its frontmatter `pruning: {stale: <n>, contradicts: <n>, duplicate: <n>, no-op: <n>, wrong home: <n>, mechanical: <n>, stays: <n>}`:

```markdown
## Pruning proposals

| Id | Rule (`file:line`, quoted) | Reason | Proposal |
|---|---|---|---|
| PN-1 | | | |
```

Every rule read has a row or is counted under `stays`: the counts add up to the rules read. Then ask which proposals the owner accepts, grouped by file. An accepted proposal is applied by whoever owns the file (the last paragraph of `references/skills/steering-validate/index.md`, §3); an accepted check is a change to the repo's tooling, and `$thasmorato-skills:tm-flow "<the check>"` routes it.
