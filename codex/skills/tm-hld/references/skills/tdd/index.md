---
name: tdd
description: Test-driven development, the red-green loop that produces tests worth keeping, and the pin-then-flip rule for bugs. Use when building features or fixing bugs test-first, or when the user mentions red-green-refactor.
---

TDD is the red → green loop. Consult these before and during every cycle.

Read `CONTEXT.md` (if present) so test names and interface vocabulary match the domain; respect the ADRs and the guidelines in the area you're touching.

## What a good test is
Verifies **behavior through public interfaces**, not implementation details. It reads like a specification ("user can checkout with valid cart") and survives refactors because it doesn't care about internal structure.

## Seams: where tests go
A **seam** is a place where behavior can be changed without editing code at that place: where an interface lives (the `architecture` skill's `rules/deep-modules.md` owns the word). A test stands at a seam, on the caller's side. Test only at **pre-agreed seams**; write them down and confirm them with the user before writing any test. You can't test everything; agreeing seams up front lands effort on the critical paths.

When the shape of that interface is itself in question (how deep the module should be, where the seam belongs, what it exposes, whether it needs an adapter), read the `architecture` skill's `rules/deep-modules.md`: the interface is the test surface, and a test that has to reach past it says the module has the wrong shape.

**Code with no test has no seam to stand at yet.** [`references/skills/tdd/untested-code.md`](untested-code.md) says how it gets its first tests before anything in it is restructured.

## Anti-patterns
- **Implementation-coupled**: mocks internal collaborators, tests privates, or verifies through a side channel. The tell: it breaks on a refactor when behavior didn't change.
- **Tautological**: the assertion recomputes the expected value the way the code does. Expected values must come from an independent source (a known-good literal, a worked example, the spec).
- **Horizontal slicing**: all tests first, then all implementation. Work in **vertical slices**: one test → one implementation → repeat, each test a tracer bullet.

## Bugs: pin the bug, then flip it
A bug is fixed test-first too, in two moves:
1. **Pin it.** Write tests that are **green because of the bug**: they assert today's wrong behavior, and they pass. That proves the test reaches the defect, at the level where the user sees it. Use the real data that exposed it when you have it.
2. **Flip it.** Next to each pin, write the test that expects the **correct** behavior. It is red. That is the red step of the fix.

Do both at **every level the bug crosses**, from the E2E or integration test that shows the symptom down to the unit where the cause lives: a bug fixed only at the bottom can still escape through the path above it. The fix turns every flipped test green. The pinned tests, which now fail, are removed only after the owner has seen the fix and the tests together. They are the record of what was wrong, and deleting them is the owner's call.

If a proposed fix arrives without its pinned and flipped tests, write them before touching the code. When the cause itself is not known, find it first with the `diagnose` skill: pinning a bug you have not located pins a guess.

## Rules of the loop
- **Red before green.** Write the failing test first, then only enough code to pass it. No speculative features.
- **One slice at a time.** One seam, one test, one minimal implementation per cycle.
- **A case is trusted once it has failed.** Each new case is seen red for the right reason before it counts. A case that starts green (a characterization test, one that pins what the code already does) is shown red by breaking the behavior it names. This matters most for an assertion about a guard, a mode, a count, a type or source text: those pass vacuously when the code they mean is never reached. `$thasmorato-skills:tm-implement` makes the break with one mutation, by script.
- **Refactor only on green.** Once the test passes, clean production and test code with the suite still green; never refactor on red. (`$thasmorato-skills:tm-implement` runs this step for every SI; the review judges the result, it does not do the refactoring.)
