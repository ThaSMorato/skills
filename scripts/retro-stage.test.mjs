import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// A review of the retro stage against its own rules found its skill and its template saying different
// things: the template had no place for half of what the skill measured, and two files disagreed on
// what a defect is. These are the places where the report, the skill and the measuring script meet.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')

// scripts/retro-measure.mjs prints the columns; the skill says how to read each by its name.
test('the retro explains the cost columns by the names the measuring script prints', () => {
  const columns = ['Minutes', 'Tool calls']

  assert.deepEqual(
    { printed: columns.filter((column) => !read('scripts/retro-measure.mjs').includes(`'${column}'`)), explained: columns.filter((column) => !read('skills/retro/SKILL.md').includes(column)) },
    { printed: [], explained: [] },
  )
})

// A defect is a `repo-code` finding, which the `findings` line of the report already counts.
test('the reports have no second place that counts a defect', () => {
  assert.deepEqual(
    { ownCount: /defect: <n>/.test(read('templates/retro.md')), aKindOfProductFinding: /^- \*\*Kind:\*\*.*defect/m.test(read('templates/evolutions.md')) },
    { ownCount: false, aKindOfProductFinding: false },
  )
})

test('the report has a slot for every category of the environment lens the retro reads from disk, and one for the sessions', () => {
  const template = read('templates/retro.md')
  const lens = read('skills/retro/environment.md')
  const readFromDisk = ['Guardrail', 'Automated checks', 'Navigation', 'Coding standards', 'Information access']

  assert.deepEqual(
    {
      categories: readFromDisk.filter((category) => !lens.includes(`| **${category}** |`)),
      slots: [...readFromDisk, 'From the sessions'].filter((slot) => !template.includes(`**${slot}:**`)),
    },
    { categories: [], slots: [] },
  )
})

// scripts/flow-state.mjs reads `features` and `tickets` from every file under docs/retro/.
test('a retro is a dated file that names what it covered, so a second run over the same scope adds one', () => {
  const dated = 'docs/retro/<YYYY-MM-DD>-<scope>.md'
  const template = read('templates/retro.md')

  assert.deepEqual(
    {
      dated: ['skills/retro/SKILL.md', 'templates/README.md'].filter((path) => !read(path).includes(dated)),
      undated: ['skills/retro/SKILL.md', 'templates/README.md', 'templates/retro.md', 'skills/flow/documents.md', 'skills/flow/tickets.md'].filter((path) => read(path).includes('docs/retro/<scope>.md')),
      covered: /^features: \[.*\]\ntickets: \[.*\]$/m.test(template),
    },
    { dated: [], undated: [], covered: true },
  )
})
