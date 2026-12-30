import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { readSteering } from './steering-files.mjs'
import { readWorktrees } from './worktrees.mjs'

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
      template: /^\| Purpose \| Command \| Runs in \| Symptom \|$/m.test(read('templates/guidelines.md')),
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

// Two definitions are cited by the heading that holds them, and never copied: the title is held from
// its own side, with whoever cites it found by listing.
test('a section another document cites by its title exists, and something cites it by that name', () => {
  const markdownFiles = (folder) => readdirSync(join(root, folder), { recursive: true }).filter((path) => path.endsWith('.md')).map((path) => join(folder, path))
  const documents = ['skills', 'commands', 'agents'].flatMap(markdownFiles)
  const titles = [
    { heading: 'Mechanical or judgement', file: 'skills/retro/environment.md' },
    { heading: 'The tests for a sentence', file: 'skills/writing-for-agents/SKILL.md' },
  ]
  const citedElsewhere = ({ heading, file }) => documents.some((path) => path !== file && read(path).includes(`*${heading}*`))

  assert.deepEqual(titles.filter((title) => !headingsOf(title.file).includes(title.heading) || !citedElsewhere(title)), [])
})

// What a project can tell an agent is written once in the router: the script that fixes a symptom, and
// the sources that show what happened. Each is a column or a table one stage fills and others read.
test('the symptom column of the commands table is filled by the generator and checked by the docs lens', () => {
  assert.deepEqual(['agents/guideline-generator.md', 'agents/review-docs.md'].filter((path) => !read(path).includes('`Symptom`')), [])
})

test('the data sources table is filled by the generator and read by the stages that would ask for access', () => {
  const readers = ['agents/guideline-generator.md', 'skills/diagnose/SKILL.md', 'skills/acceptance/SKILL.md']

  assert.deepEqual(
    { template: /^\| Source \| Holds \| How to read it \|$/m.test(read('templates/guidelines.md')), named: readers.filter((path) => !read(path).includes('**Data sources**')) },
    { template: true, named: [] },
  )
})

test('the runners table of the parallel page is filled from what the worktrees script calls nested', () => {
  const generator = read('agents/guideline-generator.md')

  assert.deepEqual(
    {
      template: /^\| Runner \| Config \| Excludes nested worktrees \|$/m.test(read('templates/parallel-sessions.md')),
      script: generator.includes('scripts/worktrees.mjs"') && generator.includes('`nested`'),
      printed: 'nested' in readWorktrees({ cwd: root }),
    },
    { template: true, script: true, printed: true },
  )
})
