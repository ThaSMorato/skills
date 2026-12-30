import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { STATE_HEADING, deltaSince, renderState, validatedState } from './validated-state.mjs'

// A validator's verdict is for one version of what it read. Recording that version part by part is
// what lets the next run judge the parts that changed and leave the others with the verdict they had.

let repo
const put = (path, text) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true })
  writeFileSync(join(repo, path), text)
}
const PLAN = 'plans/01-ledger/plan.md'
const plan = ({ revision = 1, first = 'Builds the read model.', second = 'Exports it as CSV.', extra = '', fields = 'type: feature' } = {}) =>
  `---\nkind: plan\n${fields}\nrevision: ${revision}\n---\n\n# Plan: 01 Ledger\n\n## Step Implementations\n\n### SI-1: read model\n${first}\n\n### SI-2: export\n${second}\n${extra}\n## Deliverables\n- [ ] tests green\n`
const stateOf = (...documents) => validatedState({ root: repo, documents })
const partsOf = (...documents) => stateOf(...documents).map(({ part }) => part)
const validationRecording = (state) => `---\nkind: validation\n---\n\n## Findings\n\n## Validated state\n${renderState(state)}\n\n## Notes\n`

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'validated-state-'))
})

afterEach(() => rmSync(repo, { recursive: true, force: true }))

describe('validatedState', () => {
  test('a document is recorded by its sections of the second and third level', () => {
    put(PLAN, plan())

    assert.deepEqual(partsOf(PLAN), [`${PLAN}#(frontmatter)`, `${PLAN}#(top)`, `${PLAN}#Step Implementations`, `${PLAN}#SI-1: read model`, `${PLAN}#SI-2: export`, `${PLAN}#Deliverables`])
  })

  test('a frontmatter that holds only what moves by itself is no part', () => {
    put('docs/fdd.md', '---\nstatus: approved\nmodel: any\n---\n\n## Rules\ntext\n')

    assert.deepEqual(partsOf('docs/fdd.md'), ['docs/fdd.md#(top)', 'docs/fdd.md#Rules'])
  })

  test('a heading inside a code fence starts no part', () => {
    put('docs/fdd.md', '## Contracts\n\n```markdown\n## Not a section\n```\n\n## Rules\ntext\n')

    assert.deepEqual(partsOf('docs/fdd.md'), ['docs/fdd.md#(top)', 'docs/fdd.md#Contracts', 'docs/fdd.md#Rules'])
  })

  test('two sections with one heading are two parts', () => {
    put('docs/fdd.md', '## Flow\n### Errors\none\n## Other flow\n### Errors\ntwo\n')

    assert.deepEqual(partsOf('docs/fdd.md').filter((part) => part.includes('Errors')), ['docs/fdd.md#Errors', 'docs/fdd.md#Errors (2)'])
  })
})

describe('deltaSince', () => {
  const deltaAfter = (rewrite) => {
    put(PLAN, plan())
    const validation = validationRecording(stateOf(PLAN))
    rewrite()
    return deltaSince({ validation, current: stateOf(PLAN) })
  }

  test('nothing changed: every part keeps the verdict it had', () => {
    const sut = deltaAfter(() => {})

    assert.deepEqual(sut, { recorded: true, changed: [], added: [], removed: [], unchanged: 6 })
  })

  test('an edit to one SI is the only part that changed', () => {
    const sut = deltaAfter(() => put(PLAN, plan({ second: 'Exports it as CSV, one row per entry.' })))

    assert.deepEqual({ changed: sut.changed, unchanged: sut.unchanged }, { changed: [`${PLAN}#SI-2: export`], unchanged: 5 })
  })

  test('a revision number that moved changes no part: the frontmatter is not what was judged', () => {
    const sut = deltaAfter(() => put(PLAN, plan({ revision: 2 })))

    assert.deepEqual(sut.changed, [])
  })

  // The rules a validator applies are chosen by fields of the frontmatter. The whole frontmatter was left
  // out of the record, so a plan that changed its type kept the verdict of the type it had.
  test('BUG: a plan that changed its type has no part changed', { skip: 'pinned the bug the next tests flip' }, () => {
    const sut = deltaAfter(() => put(PLAN, plan({ fields: 'type: bugfix' })))

    assert.deepEqual(sut.changed, [])
  })

  test('a field the rules are chosen by is recorded: a plan that changed its type has its frontmatter changed', () => {
    const sut = deltaAfter(() => put(PLAN, plan({ fields: 'type: bugfix' })))

    assert.deepEqual(sut.changed, [`${PLAN}#(frontmatter)`])
  })

  for (const moved of ['model: another', 'plugin_version: 9.9.9', 'harness: codex', 'instructions: [one]', 'instructions:\n  - one\n  - two', 'status: approved', 'plan_revision: 4']) {
    test(`a field that moves by itself changes no part: ${JSON.stringify(moved)}`, () => {
      const sut = deltaAfter(() => put(PLAN, plan({ fields: `type: feature\n${moved}` })))

      assert.deepEqual(sut.changed, [])
    })
  }

  // The count of SIs follows the body, which already shows an SI added: read as a judged field, it sent
  // every plan that gained an SI back to a whole validation.
  test('BUG: a plan that gained an SI and counted it has its frontmatter changed', { skip: 'pinned the bug the next tests flip' }, () => {
    const sut = deltaAfter(() => put(PLAN, plan({ fields: 'type: feature\nsis_planned: 3', extra: '\n### SI-3: totals\nSums the month.\n' })))

    assert.deepEqual(sut.changed, [`${PLAN}#(frontmatter)`])
  })

  test('the count of SIs follows the body: a plan that gained one has only that SI added', () => {
    const sut = deltaAfter(() => put(PLAN, plan({ fields: 'type: feature\nsis_planned: 3', extra: '\n### SI-3: totals\nSums the month.\n' })))

    assert.deepEqual({ changed: sut.changed, added: sut.added }, { changed: [], added: [`${PLAN}#SI-3: totals`] })
  })

  test('a line written under a judged field belongs to it: a list that changed changes the frontmatter', () => {
    put(PLAN, plan({ fields: 'type: feature\nfeatures:\n  - F1' }))
    const validation = validationRecording(stateOf(PLAN))
    put(PLAN, plan({ fields: 'type: feature\nfeatures:\n  - F2' }))

    const sut = deltaSince({ validation, current: stateOf(PLAN) })

    assert.deepEqual(sut.changed, [`${PLAN}#(frontmatter)`])
  })

  test('the same fields written in another order change no part', () => {
    put(PLAN, plan({ fields: 'type: feature\ngear: full\ntags:\n  - a\n  - b' }))
    const before = stateOf(PLAN)

    put(PLAN, plan({ fields: 'tags:\n  - a\n  - b\ngear: full\ntype: feature' }))
    const sut = stateOf(PLAN)

    assert.deepEqual(sut, before)
  })

  test('a field written under one that moves by itself is still recorded', () => {
    const sut = deltaAfter(() => put(PLAN, plan({ fields: 'instructions:\n  - one\ntype: bugfix' })))

    assert.deepEqual(sut.changed, [`${PLAN}#(frontmatter)`])
  })

  test('an SI the plan gained is added, and one it lost is removed', () => {
    const gained = deltaAfter(() => put(PLAN, plan({ extra: '\n### SI-3: totals\nSums the month.\n' })))
    const lost = deltaAfter(() => put(PLAN, plan().replace(/### SI-2[\s\S]*?(?=## Deliverables)/, '')))

    assert.deepEqual({ added: gained.added, removed: lost.removed }, { added: [`${PLAN}#SI-3: totals`], removed: [`${PLAN}#SI-2: export`] })
  })

  test('a validation that recorded no state has no delta to give: the whole document is judged', () => {
    put(PLAN, plan())

    const sut = deltaSince({ validation: '---\nkind: validation\n---\n\n## Findings\n', current: stateOf(PLAN) })

    assert.deepEqual(sut, { recorded: false })
  })
})

// A validator writes the table under this heading, and the script finds the recorded state by it.
test('a validator that runs the script with --since writes the heading the script reads', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const skills = readdirSync(join(root, 'skills'), { recursive: true }).filter((file) => file.endsWith('.md')).map((file) => join('skills', file))
  const skillOf = (path) => path.split('/')[1]
  const asksForTheDelta = [...new Set(skills.filter((path) => /validated-state\.mjs" --since/.test(readFileSync(join(root, path), 'utf8'))).map(skillOf))]
  const writesTheHeading = (skill) => skills.some((path) => skillOf(path) === skill && new RegExp(`^${STATE_HEADING}$`, 'm').test(readFileSync(join(root, path), 'utf8')))

  assert.deepEqual({ some: asksForTheDelta.length > 0, withoutTheHeading: asksForTheDelta.filter((skill) => !writesTheHeading(skill)) }, { some: true, withoutTheHeading: [] })
})
