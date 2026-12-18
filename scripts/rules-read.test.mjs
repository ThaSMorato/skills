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
const sectionOf = (text, heading) => text.split(/^(?=## )/m).find((section) => section.startsWith(heading)) ?? ''

describe('the design and the plan read the rules a node needs', () => {
  test('routes each node by what it does, and reads the rules file a row names', () => {
    const sut = sectionOf(read(DESIGN), '## 1. Inputs')

    assert.deepEqual(
      { byWhatItDoes: sut.includes('what each node does'), readsRules: /read each rules file a row names/.test(sut) },
      { byWhatItDoes: true, readsRules: true },
    )
  })

  test('the plan routes each SI by what it does, and reads the rules file a row names', () => {
    const sut = read('skills/ticket-plan/SKILL.md')

    assert.match(sut, /what each SI does against the routing table[^\n]*read each rules file a row names/)
  })

  test('records a departure from a rule, an ADR or the Exclusions as a decision citing it', () => {
    const sut = read(DESIGN)

    assert.match(sut, /departs from a guide rule, an ADR or the ticket's Exclusions[^\n]*`> Decided:`[^\n]*file and line/)
  })
})

describe('the validation applies the rules and traces kept state', () => {
  test('reads the stack guides\' rules, never the router alone', () => {
    const sut = sectionOf(read(VALIDATE), '## Sources')

    assert.deepEqual(
      { rules: sut.includes("the stack guides' rules"), routerBindsNothing: sut.includes('The router itself binds nothing') },
      { rules: true, routerBindsNothing: true },
    )
  })

  test('a departure the node map prescribes is still an IC', () => {
    assert.match(read(VALIDATE), /\*\*`IC` against a rule holds even when the node map prescribes the departure\.\*\*/)
  })

  test('every state a plan keeps is traced to a signature that carries it', () => {
    assert.match(read(VALIDATE), /\*\*Every state the plan keeps is traced\.\*\*/)
  })

  test('a file the plan cites as existing exists, and no SI edits the owner\'s criteria or ticket', () => {
    const sut = read(VALIDATE)

    assert.deepEqual(
      { citedFileExists: /cites as existing[^\n]*`GR`/.test(sut), editsOwnerFiles: /edits the ticket or the criteria file[^\n]*`IC`/.test(sut) },
      { citedFileExists: true, editsOwnerFiles: true },
    )
  })

  test('the validation file lists the sources checked, and clean needs them', () => {
    const sut = read(VALIDATE)

    assert.deepEqual(
      {
        section: /^## Sources checked\n\| Source \| Binds \| Rule applied at \|$/m.test(sut),
        cleanNeedsIt: /`status: clean` only when every finding is resolved \*\*and\*\* `## Sources checked`/.test(sut),
      },
      { section: true, cleanNeedsIt: true },
    )
  })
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
