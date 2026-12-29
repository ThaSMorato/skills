import { test, describe } from 'node:test'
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

// Pins assert a bug as it was before its fix. They fail now, so they are skipped, and stay until the owner has read them.
const PINNED = true

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')

const DESIGN = 'skills/ticket-design/SKILL.md'
const VALIDATE = 'skills/plan-validate/SKILL.md'

// Read by whoever opens `validation.md` after the run: the next round of the validator, the owner,
// the retro. A `clean` with no table is a verdict with no record of the rules it applied.
test('the validation file has a section for the sources checked, with its three columns', () => {
  assert.match(read(VALIDATE), /^## Sources checked\n\| Source \| Binds \| Rule applied at \|$/m)
})

describe('the bugs as they were, kept for the owner to read beside the fix: delete when read', () => {
  test('pin: the design matches only the planned paths against the router', { skip: PINNED }, () => {
    assert.match(read(DESIGN), /match their planned paths against the routing table, since no rule fires for a file that does not exist yet\./)
  })

  test('pin: the validator reads "the guidelines", with no record of the rules it applied', { skip: PINNED }, () => {
    const sut = read(VALIDATE)

    assert.deepEqual(
      { guidelines: sut.includes('**the ADRs, the boundary contract and the guidelines** binding in the area;'), sourcesChecked: sut.includes('## Sources checked') },
      { guidelines: true, sourcesChecked: false },
    )
  })

  test('pin: clean asks only for no open findings', { skip: PINNED }, () => {
    assert.match(read(VALIDATE), /^`status: clean` only when every finding is resolved: no open issues\. Otherwise `status: dirty`\.$/m)
  })
})
