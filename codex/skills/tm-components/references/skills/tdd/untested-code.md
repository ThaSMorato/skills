> Part of the `tdd` skill (see `references/skills/tdd/index.md`). Read when code has to change and no test covers it.

# Code with no test: the first tests, then the seam

Code that was not written test-first reaches for its dependencies from the inside (the database, the clock, the raw request), so a test has nowhere to stand. The rule holds anyway: nothing is restructured before a test can tell that its behavior was kept. Five steps, in order.

## 1. The change points
List the places the coming change has to touch, by `file:line`. Cover what will move, not the module.

**Done when** each change point is named.

## 2. The outermost seam that already exists
From each change point, walk outward to the first place a test can stand **without editing the code**: the handler called as a function, the route through the framework's test client, a command-line entry, an integration test against the test database. It is coarse and slow, and it is temporary.

**Done when** each change point has the seam it will be characterized from, agreed with the owner like any seam.

## 3. Characterization tests there
A characterization test asserts what the code does **today**, right or wrong: run it, see what comes back, and write that as the expectation. A behavior that looks like a bug is characterized too, and reported: fixing it is a behavior change, with its own tests (`references/skills/tdd/index.md`, *Bugs: pin the bug, then flip it*).

These cases start green, so each is shown red once, by one mutation at the change point it covers:

`node "references/scripts/mutate-once.mjs" --file <path> --from <text> --to <text> --log <path> -- <the case's test command>`

It exits 0 when the case killed the mutation. A survivor covers nothing: fix the case, never the code.

**Done when** every change point has a case that was seen red.

## 4. The extraction that creates the seam
With those cases green, make the one structural change that lets a test stand closer: pass the dependency in (a parameter, a constructor argument, a factory) instead of reaching for it. The database handle, the clock, the parsed request in place of the raw one. Nothing else changes, and the characterization cases stay green at every step.

**Done when** the new interface exists and the cases of step 3 are green.

## 5. Tests at the new interface, then replace
Write the tests the code should have had, at the new seam, each seen red. Then **replace, don't layer** (the `architecture` skill's `rules/deep-modules.md`): a characterization case whose behavior a new test covers is waste, and it is deleted with the owner, case by case. One that still covers what the new tests do not stays.

**Done when** every change point is covered at the new seam, and each characterization case was replaced, or kept for a stated reason.

From here the change itself is ordinary: red, green, refactor.
