import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Acceptance is the last look before the work is called done, and its record is what the retro
// counts and the owner reads: which checks drove a screen, which called an API, which never ran.
// These are the fields and sections of that record, the line the checker receives with an item, and
// the frontmatter that keeps the checker from editing the code it judges.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const ACCEPTANCE = 'skills/acceptance/SKILL.md'
const CHECKER = 'agents/acceptance-checker.md'

// Read by the harness when it loads the agent.
test('the checker is denied the tools that edit', () => {
  assert.match(read(CHECKER), /^disallowedTools: Edit, NotebookEdit$/m)
})

// scripts/retro-measure.mjs sums `by_verdict`.
test('the record counts each kind of verdict, a check without a screen and a blocked one included', () => {
  assert.match(read(ACCEPTANCE), /^by_verdict: \{browser: <n>, http: <n>, run: <n>, test: <n>, measured: <n>, not_verified: <n>, blocked: <n>\}$/m)
})

test('the record has a column for what was checked beyond the picture', () => {
  assert.match(read(ACCEPTANCE), /\| # \| Item \(quoted\) \| Source \| Verdict \| Check \| Evidence \|/)
})

test('an item carries the Depends on line the checker reads', () => {
  assert.deepEqual({ passed: read(ACCEPTANCE).includes('`Depends on:`'), read: read(CHECKER).includes('`Depends on:`') }, { passed: true, read: true })
})

test('the record has a section for what the stage provided to run the checks', () => {
  assert.match(read(ACCEPTANCE), /^## Means provided$/m)
})

test('the record has a section for the cases the exploratory pass suggests', () => {
  assert.match(read(ACCEPTANCE), /^## Suggested cases$/m)
})
