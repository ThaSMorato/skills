import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// A suite is judged by what it would catch. The stages that ask that question leave it in files
// another stage opens: the mutation an SI recorded, the end-to-end spec the plan wrote for the
// implement stage, the audit the flow lists, the provenance a guide is judged stale by. And two
// stages cite sections of the testing standard by their titles.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const FUNDAMENTALS = 'skills/testing/fundamentals.md'

test('progress.md has a line for the mutation that showed each new case red', () => {
  assert.match(read('skills/implement/SKILL.md'), /^- \*\*Mutation:\*\* /m)
})

// Cited as *Mutation testing* by skills/test-audit/SKILL.md and agents/review-tests.md.
test('the testing standard has the section on mutation testing two stages cite by its title', () => {
  assert.deepEqual(
    { section: /^## Mutation testing$/m.test(read(FUNDAMENTALS)), cited: ['skills/test-audit/SKILL.md', 'agents/review-tests.md'].filter((path) => !read(path).includes('*Mutation testing*')) },
    { section: true, cited: [] },
  )
})

// Cited as *Worth a test, and not* by skills/test-audit/SKILL.md.
test('the testing standard has the section on what is worth a test the audit cites by its title', () => {
  assert.deepEqual(
    { section: /^## Worth a test, and not$/m.test(read(FUNDAMENTALS)), cited: read('skills/test-audit/SKILL.md').includes('*Worth a test, and not*') },
    { section: true, cited: true },
  )
})

test('the audit takes the three levels its command offers, and writes where the flow looks', () => {
  const audit = read('skills/test-audit/SKILL.md')

  assert.deepEqual(
    {
      offered: read('commands/tm-test-audit.md').includes('[report | confirm | full]'),
      levels: ['`report`', '`confirm`', '`full`'].filter((level) => !audit.includes(level)),
      output: audit.includes('docs/analysis/test-audit.md'),
      listed: read('commands/tm-flow.md').includes('docs/analysis/test-audit.md'),
    },
    { offered: true, levels: [], output: true, listed: true },
  )
})

test('the end-to-end spec the plan writes is the one the implement stage reads, with a state per entry', () => {
  assert.deepEqual(
    {
      states: /^- \*\*State:\*\* new \| preserved \| manual \| updated \| deleted$/m.test(read('templates/e2e-spec.md')),
      planWrites: read('skills/ticket-plan/SKILL.md').includes('`e2e.md`'),
      implementReads: read('skills/implement/SKILL.md').includes('`e2e.md`'),
    },
    { states: true, planWrites: true, implementReads: true },
  )
})

test('a testing guide ends with the provenance the flow judges it stale by', () => {
  assert.deepEqual(
    { written: read('skills/generate-test-guide/SKILL.md').includes('`## Provenance`'), read: read('commands/tm-flow.md').includes('`## Provenance`') },
    { written: true, read: true },
  )
})

test('a diagnosis counts the same defect found elsewhere', () => {
  assert.match(read('skills/diagnose/SKILL.md'), /^siblings: /m)
})
