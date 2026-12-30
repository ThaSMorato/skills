import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { decidedElsewhere } from './decision-map.mjs'

// A prototype answers one question and is thrown away; what stays is its record. The record is read
// by the stages that come after (the map that waited for it, the design and the plan of the same
// effort), so the names it is written with are the names they look for.

const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')
const read = (path) => readFileSync(join(pluginRoot, path), 'utf8')
const skill = read('skills/prototype/SKILL.md')
const RECORDS = '`.scratch/<feature-slug>/prototypes/'

test('every branch the record can name has a file that says how it is built', () => {
  const [, branches] = skill.match(/^branch: <([^>]+)>$/m)
  const named = branches.split('|').map((branch) => branch.trim())

  assert.deepEqual({ named, missing: named.filter((branch) => !existsSync(join(pluginRoot, 'skills/prototype', `${branch}.md`)) || !skill.includes(`(${branch}.md)`)) }, { named: ['breadboard', 'logic', 'ui', 'integration'], missing: [] })
})

test('the design and the plan read the records where the prototype stage writes them', () => {
  const readers = ['skills/prototype/SKILL.md', 'skills/ticket-design/SKILL.md', 'skills/ticket-plan/SKILL.md']

  assert.deepEqual(readers.filter((path) => !read(path).includes(RECORDS)), [])
})

test('the sections a later stage is sent to are sections the record has', () => {
  const sentTo = ['skills/ticket-design/SKILL.md', 'skills/ticket-plan/SKILL.md'].flatMap((path) => [...read(path).matchAll(/record's \*\*([A-Z][a-z ]+)\*\*/g)].map(([, section]) => section))

  assert.deepEqual({ sent: sentTo.length > 0, unknown: sentTo.filter((section) => !skill.includes(`## ${section}`)) }, { sent: true, unknown: [] })
})

// A decision that waits for a prototype is taken with its fallback named. The map writes the
// condition, the record says whether it held, and the map reads that word back.
test('a conditional decision is written one way, and the record answers it with the word the map reads', () => {
  const map = read('skills/decision-map/SKILL.md')
  const conditional = '(holds if <condition>, by prototype <slug>; otherwise <the fallback>)'
  const [, answers] = skill.match(/^condition: <([^>]+)>$/m) ?? []

  assert.deepEqual(
    { shape: [map, read('templates/decision-map.md')].map((text) => text.includes(conditional)), answers, read: ['`condition: met`', '`condition: not met`'].filter((word) => !map.includes(word)) },
    { shape: [true, true], answers: 'met | not met | none', read: [] },
  )
})

test('the checks of an integration spike are a table the record keeps, one verdict per check', () => {
  const integration = read('skills/prototype/integration.md')

  assert.deepEqual([skill, integration].map((text) => text.includes('| Check | Result | Evidence |')), [true, true])
})

test('a secret an integration spike needs is typed through the owner\'s walk, a command the plugin has', () => {
  const [, command] = read('skills/prototype/integration.md').match(/`\/(tm-owner-steps)`/) ?? []

  assert.ok(command && existsSync(join(pluginRoot, 'commands', `${command}.md`)))
})

// What a prototype decided along the way is written as the marker the map's sweep already reads.
describe('a decision taken along the way', () => {
  let repo

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'prototype-record-'))
  })

  afterEach(() => rmSync(repo, { recursive: true, force: true }))

  test('is found by the sweep of the decision map, in the record where it was written', () => {
    const record = '.scratch/checkout/prototypes/provider-spike.md'
    mkdirSync(dirname(join(repo, record)), { recursive: true })
    writeFileSync(join(repo, record), '## Decided along the way\n> Decided: webhooks are verified by signature, not by IP\n')

    assert.deepEqual(decidedElsewhere({ root: repo, effort: 'checkout' }), [{ file: record, line: 2, text: 'webhooks are verified by signature, not by IP' }])
  })

  test('the record tells the writer to use that marker', () => {
    assert.match(skill, /## Decided along the way[\s\S]{0,200}> Decided:/)
  })
})
