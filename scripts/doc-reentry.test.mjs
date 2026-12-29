import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

// 146 stage commands were typed again with "- dirty validation" after them: the stage did not know a
// verdict about its document existed. The re-entry file says which verdicts each stage reads, and each
// of those stages has to reach it: the list in the file and the pointers in the commands are two ends.

const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')
const read = (path) => readFileSync(join(pluginRoot, path), 'utf8')
const REENTRY = 'skills/doc-validate/reentry.md'
const POINTER = '${CLAUDE_PLUGIN_ROOT}/' + REENTRY
const STAGE_ROW = /^\| `\/(tm-[a-z-]+)[ `]/gm

const stagesListed = [...read(REENTRY).matchAll(STAGE_ROW)].map(([, name]) => name).sort()
const commandsPointing = readdirSync(join(pluginRoot, 'commands'))
  .filter((file) => read(`commands/${file}`).includes(POINTER))
  .map((file) => file.replace(/\.md$/, ''))
  .sort()

describe('a document stage run again reads the verdict about its document', () => {
  test('the re-entry file lists the stages it serves', () => {
    assert.ok(stagesListed.length > 0)
  })

  test('every stage the file lists points at it, and no other command does', () => {
    assert.deepEqual(commandsPointing.filter((name) => name !== 'tm-doc-validate'), stagesListed)
  })

  // A pair in the file is one the validator recognises: its verdict file is where the stage will look.
  test('every pair the file names is a pair the validator writes a verdict for', () => {
    const pairs = (text) => [...text.matchAll(/`([a-z]+ → [a-z]+)`/g)].map(([, pair]) => pair)
    const recognised = new Set(pairs(read('skills/doc-validate/SKILL.md')))

    assert.deepEqual(pairs(read(REENTRY)).filter((pair) => !recognised.has(pair)), [])
  })

  test('the validator sends a dirty pair back through the same file', () => {
    assert.ok(read('commands/tm-doc-validate.md').includes(POINTER))
  })
})
