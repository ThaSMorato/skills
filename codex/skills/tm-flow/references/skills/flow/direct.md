> Part of the `flow` skill (see `references/skills/flow/index.md`). Read when the gear is Direct and the owner asked for the change.

# Direct: the change is made in this session
A Direct change has no stage, so it has no `/new` and no command to type again. Once the owner confirmed the gear, make the change here: sending a one-line change back to be asked for a second time is what the owner refuses.

1. **Say what will change**, in one line: the file and the behavior.
2. **Test first.** Read the `tdd` skill (`references/skills/tdd/index.md`). A behavior change starts with a failing test at the level the project tests it; a bug whose cause is known is pinned, then flipped. A constant, a text or a configuration value no test could see is changed without one, and the report says so.
3. **Run what the change can break**: the tests of the area, the type check and the linter, by the commands `docs/guidelines.md` gives.
4. **Report** the files changed, the test seen red and then green (or why there is none) and what was run. Committing stays with the owner.

**It stops being Direct**, whatever its size, when it needs a decision an approved document holds, a new dependency edge, a migration, a second seam, or a behavior nobody can tell from reading the code and no test covers. Stop before the change, say what was found and name the gear it is now.
