import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// The repo's instructions reach the agent only when they are where the harness looks. These are the
// names a harness, a script or another stage reads: where the guides are pointed at from, the column
// that says where a command runs, and the verdict file of the steering validator.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')

// Claude Code loads a file of `.claude/rules/` for the paths its `paths:` frontmatter lists.
test('the guidelines stage points Claude Code at each guide from a rules file scoped by paths', () => {
  const generator = read('agents/guideline-generator.md')

  assert.deepEqual({ rulesFile: generator.includes('`.claude/rules/<tech>.md`'), scope: generator.includes('`paths:`') }, { rulesFile: true, scope: true })
})

test('the column that says where a command runs is the one the generator fills and the plan reads', () => {
  assert.deepEqual(
    {
      template: /^\| Purpose \| Command \| Runs in \|$/m.test(read('templates/guidelines.md')),
      namedBy: ['agents/guideline-generator.md', 'skills/ticket-plan/SKILL.md'].filter((path) => !read(path).includes('`Runs in`')),
    },
    { template: true, namedBy: [] },
  )
})

// The finding codes are written into the verdict file, which `/tm-flow` reads for the verdict.
test('the steering validator has its finding codes, and writes its verdict where the flow looks for it', () => {
  const skill = read('skills/steering-validate/SKILL.md')

  assert.deepEqual(
    {
      categories: ['`CT`', '`SR`', '`DP`', '`SH`', '`PL`'].filter((id) => !skill.includes(id)),
      verdictFile: [skill, read('skills/flow/documents.md')].map((text) => text.includes('`docs/validation/steering.md`')),
    },
    { categories: [], verdictFile: [true, true] },
  )
})
