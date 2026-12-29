import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { MEASURED_FIELDS } from './retro-measure.mjs'

// A retro of 0.7.0 over 65 Claude Code sessions and 356 Codex threads found almost all of its cost in
// input tokens: a context of 200k and more, re-sent on every call. What that wave left that a file or
// a script reads is held here: a finding code, a file beside the PRD, a field the retro counts, what
// the Codex build writes, and the wordings no document goes back to.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const markdownFiles = (folder) => readdirSync(join(root, folder), { recursive: true }).filter((path) => path.endsWith('.md')).map((path) => `${folder}/${path}`)
const stageDocuments = ['skills', 'commands', 'agents', 'templates', 'adapters'].flatMap(markdownFiles)

test('no document tells its reader to read a living document whole', () => {
  assert.deepEqual(stageDocuments.filter((path) => /read (it|them) whole/.test(read(path))), [])
})

test('no document sends the owner to the next command without /clear before it, or with /compact', () => {
  assert.deepEqual(stageDocuments.filter((path) => /Next: `\/tm-|`\/compact`, then `\/tm-/.test(read(path))), [])
})

test('no command restates the asking skill beside the call that loads it', () => {
  assert.deepEqual(markdownFiles('commands').filter((path) => /resolve every id to what it means/.test(read(path))), [])
})

// The finding code is written into the validation file; the amendment rules name the check by it.
test('a living document over its size budget has a finding code, which the amendment rules cite', () => {
  assert.deepEqual(
    { category: /^\| `SB-N` \| Document size \|/m.test(read('skills/doc-validate/SKILL.md')), cited: read('skills/doc-validate/living.md').includes('`SB`') },
    { category: true, cited: true },
  )
})

// `prd-writer` writes the file and `/tm-doc-validate` compares it with the PRD.
test('the serialization of the PRD lives beside the document, not inside it', () => {
  const template = read('templates/prd.md')

  assert.deepEqual(
    {
      inline: /```json/.test(template) || /^## JSON contract/m.test(template),
      sidecar: ['templates/prd.md', 'agents/prd-writer.md', 'skills/doc-validate/SKILL.md'].filter((path) => !read(path).includes('prd.contract.json')),
    },
    { inline: false, sidecar: [] },
  )
})

// A PRD from before 0.7.1 still has the section, in a project's repository.
test('every stage that meets an old PRD names the section it carried by its heading', () => {
  const meetAnOldPrd = ['agents/prd-writer.md', 'skills/doc-validate/living.md', 'skills/doc-validate/SKILL.md', 'commands/tm-docs-migrate.md']

  assert.deepEqual(meetAnOldPrd.filter((path) => !read(path).includes('`## JSON contract`')), [])
})

test('every citation of an asking section lands in the file that holds it', () => {
  const core = read('skills/asking/SKILL.md')
  const holds = (file, number) => new RegExp(`^## ${number}\\. `, 'm').test(read(`skills/asking/${file}`))
  const homeOf = (number) => (holds('SKILL.md', number) ? 'SKILL.md' : core.match(new RegExp(`\\[\`([a-z]+\\.md)\`\\][^\\n]*§${number}\\b`))?.[1])
  const sources = ['skills', 'commands', 'agents', 'templates', 'docs/anatomy'].flatMap(markdownFiles)
  const cited = new Set(sources.flatMap((path) => [...read(path).matchAll(/`asking`[^\n§]{0,60}((?:§\d(?:[^\n§]{0,12})?)+)/g)].flatMap(([, list]) => [...list.matchAll(/§(\d)/g)].map(([, number]) => number))))

  assert.deepEqual(
    { cited: [...cited].sort().length >= 4, astray: [...cited].filter((number) => !homeOf(number) || !holds(homeOf(number), number)) },
    { cited: true, astray: [] },
  )
})

// scripts/retro-measure.mjs sums `source_read` from the acceptance record.
test('the source the checker opened is kept in the acceptance record, where the retro counts it', () => {
  const stage = read('skills/acceptance/SKILL.md')

  assert.deepEqual(
    {
      returned: read('agents/acceptance-checker.md').includes('**Source read:**'),
      counted: /^source_read: <count/m.test(stage),
      section: /^## Source read$/m.test(stage),
      measured: MEASURED_FIELDS.acceptance.includes('source_read'),
    },
    { returned: true, counted: true, section: true, measured: true },
  )
})

// What scripts/build-codex.mjs writes for Codex, which has other names for the same things.
test('in the Codex package a fresh conversation is /new', () => {
  const asking = read('codex/skills/asking/SKILL.md')

  assert.deepEqual({ fresh: /`\/new`, then/.test(asking), claudeCommand: /`\/clear`/.test(asking) }, { fresh: true, claudeCommand: false })
})

test('in the Codex package the implement entry names the tools a wait is made with', () => {
  const implement = read('codex/skills/tm-implement/SKILL.md')

  assert.deepEqual(['`yield_time_ms`', '`wait_agent`', '`send_message`'].filter((tool) => !implement.includes(tool)), [])
})
