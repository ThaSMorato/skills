import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// What breaks between stages is rarely a stage: it is the handoff, and a handoff is a file one stage
// writes and the next one opens. These are the fields, sections and paths the next reader looks for.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const PR = 'skills/pr/SKILL.md'

// Read from the artifact by the next run of the same judge, which counts from it.
test('a judge records which run its verdict is', () => {
  assert.deepEqual(['skills/doc-validate/SKILL.md', 'skills/change-review/review-file.md'].filter((path) => !/^run: </m.test(read(path))), [])
})

test('progress.md has the section a stop report writes an open prerequisite to', () => {
  assert.deepEqual(
    { progress: /^## Open prerequisites$/m.test(read('skills/implement/first-run.md')), written: read('skills/asking/handoff.md').includes('`## Open prerequisites`') },
    { progress: true, written: true },
  )
})

// scripts/flow-state.mjs looks for the body of a pull request at this path.
test('the body of a pull request is written where the flow looks for it, with its section for changed decisions', () => {
  const pr = read(PR)

  assert.deepEqual(
    {
      path: pr.includes('.scratch/<feature-slug>/prs/<NN>-<slug>.md'),
      decisions: /^## Decisions that change the request$/m.test(pr),
      supersedingMarker: ['commands/tm-flow.md', PR].filter((path) => !read(path).includes('`> Decided (supersedes …)`')),
    },
    { path: true, decisions: true, supersedingMarker: [] },
  )
})

test('a ticket has the Tracker line the pull request stage and the tickets stage read', () => {
  assert.deepEqual(
    { template: /^- \*\*Tracker:\*\* /m.test(read('templates/ticket.md')), readers: [PR, 'commands/tm-tickets.md'].filter((path) => !read(path).includes('`Tracker:`')) },
    { template: true, readers: [] },
  )
})
