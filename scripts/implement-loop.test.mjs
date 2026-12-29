import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// `progress.md` is the state of the implement loop: every SI, in whatever session it runs, opens it
// to know what was failing before the ticket started, and the spec review opens it to tell a small
// adaptation from drift. These are the fields and lines those readers look for.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
// The mold of `progress.md`, read once, when a fresh run creates the file.
const PROGRESS_MOLD = 'skills/implement/first-run.md'
const progressFrontmatter = read(PROGRESS_MOLD).match(/```markdown\n---\nkind: progress\n([\s\S]*?)\n---\n/)?.[1] ?? ''

// Read by the loop itself, in the sessions after the one that wrote them.
test('progress.md records what was already failing before the first SI', () => {
  assert.deepEqual(
    { field: /^baseline_failures: /m.test(progressFrontmatter), section: /^## Baseline$/m.test(read(PROGRESS_MOLD)) },
    { field: true, section: true },
  )
})

test('the Deviation line an SI records is the one the spec review reads', () => {
  assert.deepEqual(
    { recorded: read(PROGRESS_MOLD).includes('- **Deviation:**'), read: read('agents/review-spec.md').includes('`Deviation:`') },
    { recorded: true, read: true },
  )
})
