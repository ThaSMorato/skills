import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// What a stage cost is measured, not guessed: minutes and tool calls per stage from the session,
// per ticket in the retro, with the model and effort that did the work, and whether CI went red
// after the pull request opened. Each number is a field or a table one stage writes and a script or
// another stage sums.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')

// scripts/session-extract.mjs writes the table and scripts/retro-measure.mjs reads it, both by its heading.
test('the meta-retro has the Cost by stage section the scripts write and read, and its sum in the frontmatter', () => {
  const metaRetro = read('templates/meta-retro.md')

  assert.deepEqual(
    {
      frontmatter: /^cost: \{minutes: <n>, idle_minutes: <n>, tool_calls: <n>, failed_calls: <n>, result_chars: <n>, invocations: <n>, other_answers: <n>, clarifications: <n>, overrules: <n>\}$/m.test(metaRetro),
      columns: /^\| Stage \| Minutes \| Idle \| Tool calls \| Failed calls \| Result chars \| Invocations \|/m.test(metaRetro),
      section: /^## Cost by stage \(required\)$/m.test(metaRetro),
      namedBy: ['commands/tm-session-analyze.md', 'scripts/session-extract.mjs', 'scripts/retro-measure.mjs'].filter((path) => !read(path).includes('Cost by stage')),
    },
    { frontmatter: true, columns: true, section: true, namedBy: [] },
  )
})

test('the kind the extract gives a message sent mid-turn is one the analyst knows', () => {
  assert.deepEqual(
    { extract: read('scripts/session-extract.mjs').includes("'queued'"), analyst: read('agents/session-segment-analyst.md').includes('`queued`') },
    { extract: true, analyst: true },
  )
})

// scripts/retro-measure.mjs groups the totals by the author fields of progress.md.
test('the progress file records the effort the work ran at', () => {
  assert.match(read('skills/implement/SKILL.md'), /^effort: <the effort level/m)
})

// scripts/flow-state.mjs opens the record; scripts/retro-measure.mjs sums the field.
test('the pull request leaves a record beside its body, with whether CI went red after it opened', () => {
  const pr = read('skills/pr/SKILL.md')

  assert.deepEqual(
    { record: pr.includes('prs/<NN>-<slug>.record.md'), field: /^ci_red_after_open: pending \| true \| false$/m.test(pr), state: read('scripts/flow-state.mjs').includes('.record.md') },
    { record: true, field: true, state: true },
  )
})

test('the cross-project report has a row for the cost per ticket', () => {
  assert.match(read('templates/flow-report.md'), /^\| Cost per ticket /m)
})
