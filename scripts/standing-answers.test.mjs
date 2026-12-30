import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// `docs/standing-answers.md` is written in one session and read in every later one: a stage appends
// an entry in the template's format, and any stage matches an entry to the gate it is about to open.
// The fields and the gate names are the contract between the two; the sentences around them are not.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const TEMPLATE = 'templates/standing-answers.md'
const READING_RULE = 'skills/asking/standing-answers.md'
const read = (path) => readFileSync(join(root, path), 'utf8')
const markdownIn = (folder) => readdirSync(join(root, folder), { recursive: true }).filter((file) => file.endsWith('.md')).map((file) => join(folder, file))
const stageDocuments = ['skills', 'commands', 'agents'].flatMap(markdownIn)

const GATE_NAME = /`([a-z]+: [a-z-]+)`/g
const NAMED_IN_A_STAGE = /\bgate `([a-z]+: [a-z-]+)`/g
const gatesTheTemplateLists = () => [...read(TEMPLATE).match(/^NAMED GATES:.*$/m)[0].matchAll(GATE_NAME)].map(([, name]) => name)

test('an entry carries the fields a stage matches it to a gate by', () => {
  const fields = ['Stage', 'Gate', 'Answer', 'Applies when', 'Status']
  const template = read(TEMPLATE)
  const rule = read(READING_RULE)

  const missing = fields.filter((field) => !template.includes(`- **${field}:** `) || !rule.includes(`**${field}**`))

  assert.deepEqual(missing, [])
})

test('a gate a stage names is one the template lists', () => {
  const listed = gatesTheTemplateLists()

  const unlisted = stageDocuments.flatMap((path) => [...read(path).matchAll(NAMED_IN_A_STAGE)].filter(([, name]) => !listed.includes(name)).map(([, name]) => `${path}: ${name}`))

  assert.deepEqual(unlisted, [])
})

test('a gate the template lists is named by a stage', () => {
  const named = new Set(stageDocuments.flatMap((path) => [...read(path).matchAll(NAMED_IN_A_STAGE)].map(([, name]) => name)))

  assert.deepEqual(gatesTheTemplateLists().filter((name) => !named.has(name)), [])
})
