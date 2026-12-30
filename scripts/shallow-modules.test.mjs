import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

// `/tm-analyze shallow` hunts modules worth deleting or deepening in code that already exists. The
// mode is one word of the command, run by an agent of its own; the names that cross between the
// command, the agent, the architecture rule it applies and the stages it sends work to are pinned here.

const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')
const read = (path) => readFileSync(join(pluginRoot, path), 'utf8')
const COMMAND = 'commands/tm-analyze.md'
const AGENT = 'agents/shallow-module-hunter.md'

test('the mode is a word of the command, and the agent it calls exists', () => {
  const command = read(COMMAND)
  const [, called] = command.match(/## Shallow modules[\s\S]*?call the Agent tool with `([a-z-]+)`/i) ?? []

  assert.deepEqual({ hint: /^argument-hint: .*shallow/m.test(command), agent: existsSync(join(pluginRoot, 'agents', `${called}.md`)) }, { hint: true, agent: true })
})

test('the command reads the report where the agent writes it', () => {
  const [, written] = read(AGENT).match(/Write `(docs\/analysis\/[a-z-]+\.md)`/) ?? []

  assert.ok(written && read(COMMAND).includes(`\`${written}\``), `the command does not name ${written}`)
})

test('every stage a candidate is sent to is a command the plugin has', () => {
  const sent = [...new Set([...read(AGENT).matchAll(/`\/(tm-[a-z-]+)/g)].map(([, command]) => command))]

  assert.deepEqual({ several: sent.length >= 3, unknown: sent.filter((command) => !existsSync(join(pluginRoot, 'commands', `${command}.md`))) }, { several: true, unknown: [] })
})

test('the tests the agent applies are the ones the architecture rule defines, by name', () => {
  const rule = read('skills/architecture/rules/deep-modules.md')
  const [, table] = read(AGENT).match(/\| Test, from the rule \|[^\n]*\n\|[-|]+\n((?:\|[^\n]*\n)+)/)
  const applied = table.trim().split('\n').map((row) => row.split('|')[1].trim())

  assert.deepEqual({ applied: applied.length, undefined: applied.filter((name) => !rule.includes(`**${name}.**`)) }, { applied: 3, undefined: [] })
})
