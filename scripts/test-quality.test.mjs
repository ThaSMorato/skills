import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// A suite is judged by what it would catch. The stages that ask that question leave it in files
// another stage opens: the mutation an SI recorded, the end-to-end spec the plan wrote for the
// implement stage, the audit the flow lists, the provenance a guide is judged stale by. And two
// stages cite sections of the testing standard by their titles.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const FUNDAMENTALS = 'skills/testing/fundamentals.md'
const stageDocuments = ['skills', 'commands', 'agents'].flatMap((folder) => readdirSync(join(root, folder), { recursive: true }).filter((path) => path.endsWith('.md')).map((path) => join(folder, path)))
const citedOutsideTheSkill = (title) => stageDocuments.some((path) => !path.startsWith('skills/testing/') && read(path).includes(title))

test('progress.md has a line for the mutation that showed each new case red', () => {
  assert.match(read('skills/implement/first-run.md'), /^- \*\*Mutation:\*\* /m)
})

// The test audit and the tests lens send their reader to the section by its title.
test('the testing standard has the section on mutation testing other stages cite by its title', () => {
  assert.deepEqual(
    { section: /^## Mutation testing$/m.test(read(FUNDAMENTALS)), cited: citedOutsideTheSkill('*Mutation testing*') },
    { section: true, cited: true },
  )
})

// The test audit sends its reader to the section by its title.
test('the testing standard has the section on what is worth a test the audit cites by its title', () => {
  assert.deepEqual(
    { section: /^## Worth a test, and not$/m.test(read(FUNDAMENTALS)), cited: citedOutsideTheSkill('*Worth a test, and not*') },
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
      listed: read('skills/flow/documents.md').includes('docs/analysis/test-audit.md'),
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
    { written: read('skills/generate-test-guide/SKILL.md').includes('`## Provenance`'), read: read('skills/flow/gears.md').includes('`## Provenance`') },
    { written: true, read: true },
  )
})

test('a diagnosis counts the same defect found elsewhere', () => {
  assert.match(read('skills/diagnose/SKILL.md'), /^siblings: /m)
})
