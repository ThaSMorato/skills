> Part of the `acceptance` skill (see `<plugin root>/agent-references/skills/acceptance/index.md`). Read when an item failed.

# A failed item: fixed here, or sent back
A failure whose fix is one line does not earn `/new`, `$thasmorato-skills:tm-implement` and a second acceptance typed by hand. The verdict is `failed` either way: the record says what the software did when it was checked.

**A failure is simple when all of these hold:**

- the evidence shows the cause, so nothing has to be diagnosed;
- the fix stays inside what the plan decided: no criterion, contract, schema or dependency changes, and no SI is reopened;
- it is one place (a condition, a value, a text, a call that is missing) in a file this ticket already changed.

Anything else is reported, and the fix goes back through `$thasmorato-skills:tm-implement`'s loop before this stage runs again. So does the fourth simple failure of one run: a ticket with that many was not finished.

**Fixing a simple one:**

1. Write the verdict `failed` in the record first, with its evidence.
2. Ask before touching the code, one structured choice per failure (gate `acceptance: simple-fix`): fix it here, or send it back.
3. Test first: read the `tdd` skill (`<plugin root>/skills/tdd/SKILL.md`), write the test that fails for the reason the item failed, then the fix, then run the tests of the area.
4. Record it in the ticket's `progress.md` under `## Fixed during acceptance`: the item in its words, the cause at `file:line`, the test and the files changed.
5. Run this stage again, whole, once every simple failure is fixed: production code changed, so every earlier verdict is stale. The new record keeps a line per fix under `## Fixed during acceptance`, each with the `failed` verdict it answered.

An item that fails again after its fix is not simple: it goes back through the loop. The report says the fixes were not reviewed, and `$thasmorato-skills:tm-review <slug>` reviews them as a round of their own.
