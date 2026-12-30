import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

// Four stages share the vocabulary of deep modules: where a seam is, what a public entry is, how an
// interface is chosen, how code with no test gets its first one. A word that crosses two of them is
// written the same in both, and a file one stage sends the reader to is there.

const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')
const read = (path) => readFileSync(join(pluginRoot, path), 'utf8')

test('the test-first skill defines a seam with the words of the architecture rule', () => {
  const [, definition] = read('skills/architecture/rules/deep-modules.md').match(/^- \*\*Seam\*\*: ([^;]+);/m)

  assert.ok(read('skills/tdd/SKILL.md').includes(definition), `the tdd skill does not say "${definition}"`)
})

test('a path with no test is sent to the file that says how its first tests are written', () => {
  const [, sent] = read('skills/tidy/SKILL.md').match(/the `tdd` skill's `([a-z-]+\.md)`/) ?? []

  assert.ok(sent && existsSync(join(pluginRoot, 'skills/tdd', sent)) && read('skills/tdd/SKILL.md').includes(`(${sent})`), `no skills/tdd/${sent} the tdd skill points at`)
})

test('the flags the characterization step passes are flags the mutation script reads', () => {
  const script = read('scripts/mutate-once.mjs')
  const [, call] = read('skills/tdd/untested-code.md').match(/mutate-once\.mjs" ([^`]+)`/)
  const flags = call.match(/--[a-z]+/g)

  assert.deepEqual({ passed: flags.length >= 3, unknown: flags.filter((flag) => !script.includes(`'${flag.slice(2)}'`) && !script.includes(`'${flag}'`)) }, { passed: true, unknown: [] })
})

// The boundary contract is written by one agent and turned into linter rules by another stage.
test('the public entry of a component has one name, from the template to the stage that enforces it', () => {
  const key = 'entry'
  const template = read('templates/boundaries.md')
  const holders = { template: new RegExp(`^    ${key}: `, 'm').test(template), architect: read('agents/boundary-architect.md').includes(`\`${key}\``), guardrails: read('skills/guardrails/SKILL.md').includes(`\`${key}\``) }

  assert.deepEqual(holders, { template: true, architect: true, guardrails: true })
})

test('the section the architect is told to write is a section of the template', () => {
  const [, section] = read('agents/boundary-architect.md').match(/\*\*([A-Z][a-z]+ entries)\*\*/) ?? []

  assert.ok(section && read('templates/boundaries.md').includes(`## ${section}`), `no "## ${section}" in the template`)
})

test('the design stage reaches the file that says how an interface is designed twice, and the words it compares by are the rule\'s', () => {
  const twice = read('skills/ticket-design/design-twice.md')
  const rule = read('skills/architecture/rules/deep-modules.md')
  const compared = ['Depth', 'Locality', 'Leverage']

  assert.deepEqual(
    { reached: read('skills/ticket-design/SKILL.md').includes('`design-twice.md`'), compared: compared.filter((word) => !twice.includes(`| ${word} |`) || !rule.includes(`- **${word}**:`)) },
    { reached: true, compared: [] },
  )
})
