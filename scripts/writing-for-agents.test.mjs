import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { KNOWLEDGE_SKILLS } from './skill-kinds.mjs'

// Several stages write files an agent loads: the guidelines router and the lines it plants in
// CLAUDE.md and AGENTS.md, the stack and test guides, a rule a retro proposes. Their writing standard
// is a reference skill, and other documents cite parts of it by name.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')

test('the writing standard for agent documents is an open reference skill the plugin ships', () => {
  assert.deepEqual(
    { open: KNOWLEDGE_SKILLS.includes('writing-for-agents'), listed: JSON.parse(read('.claude-plugin/plugin.json')).skills.includes('./skills/writing-for-agents') },
    { open: true, listed: true },
  )
})

test('the skill has the section and the two tests other documents cite by name', () => {
  const skill = read('skills/writing-for-agents/SKILL.md')
  const citeTheSection = ['agents/guideline-generator.md', 'skills/generate-stack-guide/SKILL.md', 'skills/generate-test-guide/SKILL.md', 'commands/tm-session-analyze.md']
  const sessionAnalysis = read('commands/tm-session-analyze.md')

  assert.deepEqual(
    {
      section: /^## The tests for a sentence$/m.test(skill),
      sectionCited: citeTheSection.filter((path) => !read(path).includes('tests for a sentence')),
      tests: ['No-op', 'Wrong home'].filter((name) => !skill.includes(`| **${name}** |`) || !sessionAnalysis.includes(name)),
    },
    { section: true, sectionCited: [], tests: [] },
  )
})

test('the category a steering-file finding goes under is the same in the lens, the stage and the report', () => {
  const category = '**Steering files**'

  assert.deepEqual(['skills/retro/environment.md', 'commands/tm-session-analyze.md', 'templates/meta-retro.md'].filter((path) => !read(path).includes(category)), [])
})

// Each harness loads its instruction files from fixed places; the analysis reads the same ones.
test('the session analysis names the steering files by the paths the harnesses load them from', () => {
  const sessionAnalysis = read('commands/tm-session-analyze.md')

  assert.deepEqual(['`.claude/CLAUDE.md`', '`CLAUDE.local.md`', '`~/.claude/CLAUDE.md`', '`~/.codex/AGENTS.md`'].filter((path) => !sessionAnalysis.includes(path)), [])
})

// scripts/session-extract.mjs ends a tool call it summarizes with ` [failed, <n> chars]`.
test('the mark the extract puts on a failed call is the one the analyst is shown', () => {
  assert.deepEqual(
    { extract: read('scripts/session-extract.mjs').includes(' [failed, ${result.chars} chars]'), analyst: /\[failed, \d+ chars\]/.test(read('agents/session-segment-analyst.md')) },
    { extract: true, analyst: true },
  )
})

// The anatomy's checklist asked the author to look for these by eye. A pattern a test can see is a
// check, not a rule in prose: the skill's own wrong-home test.
const promptFiles = () =>
  ['skills', 'commands', 'agents'].flatMap((folder) => readdirSync(join(root, folder), { recursive: true }).filter((path) => path.endsWith('.md')).map((path) => join(folder, path)))

function looseEnds(text) {
  const found = []
  let fenced = false
  let open = null
  text.split('\n').forEach((line, index) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced
    if (fenced) return
    const level = line.match(/^(#{1,6}) /)?.[1].length
    if (/^\s*[-*]\s*$/.test(line)) found.push(`line ${index + 1}: a bullet with nothing in it`)
    if (level && open && open.empty && level <= open.level) found.push(`line ${open.line}: a section with nothing in it`)
    if (level) open = { level, line: index + 1, empty: true }
    else if (line.trim() && open) open.empty = false
  })
  return open?.empty ? [...found, `line ${open.line}: a section with nothing in it`] : found
}

test('a document with an empty section and a stray bullet is caught', () => {
  assert.deepEqual(looseEnds('# Title\n\n## Empty\n\n## Full\n- one\n- \n'), ['line 3: a section with nothing in it', 'line 7: a bullet with nothing in it'])
})

test('no skill, command or agent prompt carries a stray bullet or an empty section', () => {
  assert.deepEqual(promptFiles().flatMap((path) => looseEnds(read(path)).map((found) => `${path} ${found}`)), [])
})
