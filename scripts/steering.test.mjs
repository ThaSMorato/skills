import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { readSteering } from './steering-files.mjs'

// The repo's instructions reach the agent only when they are where the harness looks. These are the
// names a harness, a script or another stage reads: where the guides are pointed at from, the column
// that says where a command runs, and the verdict file of the steering validator.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const headingsOf = (path) => read(path).split('\n').filter((line) => line.startsWith('## ')).map((line) => line.slice(3))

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
      categories: ['`CT`', '`SR`', '`DP`', '`SH`', '`PD`', '`PL`'].filter((id) => !skill.includes(id)),
      verdictFile: [skill, read('skills/flow/documents.md')].map((text) => text.includes('`docs/validation/steering.md`')),
    },
    { categories: [], verdictFile: [true, true] },
  )
})

// The validator judges the pairs the inventory prints: the field and the state are written in both.
test('the pairs the validator judges are the field and the state the inventory prints', () => {
  const repo = mkdtempSync(join(tmpdir(), 'steering-pair-'))
  writeFileSync(join(repo, 'CLAUDE.md'), '- Coverage is pragmatic.\n')
  writeFileSync(join(repo, 'AGENTS.md'), '- Everything is fully tested.\n')
  const inventory = readSteering({ root: repo })
  rmSync(repo, { recursive: true, force: true })
  const skill = read('skills/steering-validate/SKILL.md')

  assert.deepEqual(
    { field: Object.keys(inventory).filter((key) => key === 'pairs' && skill.includes('`pairs`')), state: inventory.pairs.map(({ state }) => skill.includes(`\`${state}\``)) },
    { field: ['pairs'], state: [true] },
  )
})

// The pruning pass is reached by an argument of the command, and classifies with two definitions it
// does not copy: each is cited by the heading that holds it.
test('the pruning pass is reached from the command, and the headings it cites exist', () => {
  const pruning = read('skills/steering-validate/pruning.md')
  const cited = [
    { heading: 'Mechanical or judgement', file: 'skills/retro/environment.md' },
    { heading: 'The tests for a sentence', file: 'skills/writing-for-agents/SKILL.md' },
  ]

  assert.deepEqual(
    {
      argument: /^argument-hint: .*prune/m.test(read('commands/tm-steering-validate.md')),
      pointer: read('skills/steering-validate/SKILL.md').includes('`pruning.md`'),
      missing: cited.filter(({ heading, file }) => !pruning.includes(`*${heading}*`) || !headingsOf(file).includes(heading)),
    },
    { argument: true, pointer: true, missing: [] },
  )
})
