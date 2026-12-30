import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// A stack guide's router sends you to a rules file by what the code does ("Returning a failure" ->
// `rules/errors-as-values.md`), not by its path. The design matched planned paths and the validator
// read "the guidelines", so both stopped at the router: five plans on 0.7.0 to 0.7.2, in two projects,
// prescribed what a rule forbids (a `Symbol` sentinel, `permit!` copied from a sibling, `null` for
// "nothing") and were validated `clean`; the review found each one. The validation now cites the rule
// it applied, and traces every state a plan keeps to a signature that can carry it.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')

const VALIDATE = 'skills/plan-validate/SKILL.md'

// Read by whoever opens `validation.md` after the run: the next round of the validator, the owner,
// the retro. A `clean` with no table is a verdict with no record of the rules it applied.
test('the validation file has a section for the sources checked, with its three columns', () => {
  assert.match(read(VALIDATE), /^## Sources checked\n\| Source \| Binds \| Rule applied at \|$/m)
})
