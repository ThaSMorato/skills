import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { openElsewhere } from './decision-map.mjs'

// An interview that outgrows one session hands its open questions to the decision map, and a risk it
// hears has to land where the PRD will read it. The names that cross those hand-offs are pinned here.

const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')
const read = (path) => readFileSync(join(pluginRoot, path), 'utf8')
const interview = read('skills/interview/SKILL.md')
const brief = read('templates/requirements-brief.md')

test('a question at the wrong fidelity is typed with a type the decision map resolves', () => {
  const [, ...typed] = interview.match(/Open question typed `([a-z ]+)` or `([a-z ]+)`/) ?? []
  const [, table] = read('skills/decision-map/SKILL.md').match(/\| Type \| Resolved by \|\n\|[-|]+\n((?:\|[^\n]*\n)+)/)
  const resolved = table.trim().split('\n').map((row) => row.split('|')[1].trim())

  assert.deepEqual({ typed, unknown: typed.filter((type) => !resolved.includes(type)) }, { typed: ['prototype', 'research'], unknown: [] })
})

test('the interview and its command graduate to a command the plugin has', () => {
  const offering = [interview, read('commands/tm-interview.md')].map((text) => text.includes('`/tm-decision-map <effort>`'))

  assert.deepEqual({ offering, command: existsSync(join(pluginRoot, 'commands/tm-decision-map.md')) }, { offering: [true, true], command: true })
})

test('what an early exit leaves under the brief\'s own heading is what the map reads as open', () => {
  const repo = mkdtempSync(join(tmpdir(), 'interview-'))
  const heading = brief.split('\n').find((line) => /^## Open questions/.test(line))
  mkdirSync(join(repo, '.scratch/checkout'), { recursive: true })
  writeFileSync(join(repo, '.scratch/checkout/brief.md'), `${heading}\n- (prototype) how does the refund screen behave with two cards?\n`)

  const sut = openElsewhere({ root: repo, effort: 'checkout' })

  rmSync(repo, { recursive: true, force: true })
  assert.deepEqual(sut.map(({ text }) => text), ['(prototype) how does the refund screen behave with two cards?'])
})

test('the security question lands in a section the brief has', () => {
  const [, section] = interview.match(/security question[\s\S]{0,700}?brief's \*\*([A-Z][a-z ]+)\*\*/) ?? []

  assert.ok(section && new RegExp(`^## ${section}\\b`, 'm').test(brief), `no "## ${section}" in the brief template`)
})
