import { test } from 'node:test'
import assert from 'node:assert/strict'
import { accessSync, constants, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

// `/tm-guardrails` records what each check costs and how much it examined, and `/tm-retro` reads that
// record later to see a check that slowed down or stopped looking. The scripts the stage copies into a
// repository are named in its text, and the rules it lets the owner keep are the script's own.

const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')
const read = (path) => readFileSync(join(pluginRoot, path), 'utf8')
const skill = read('skills/guardrails/SKILL.md')
const checks = read('skills/guardrails/checks.md')

const headerOf = (text) => text.split('\n').find((line) => /^\| Check \|/.test(line)).split('|').map((cell) => cell.trim()).filter(Boolean)

test('every script the stage copies into a repository exists and can be run', () => {
  const copied = [...new Set([...skill.matchAll(/`([a-z-]+\.sh)`/g)].map(([, name]) => name))].sort()
  const runnable = copied.filter((name) => {
    accessSync(join(pluginRoot, 'skills/guardrails', name), constants.X_OK)
    return true
  })

  assert.deepEqual({ copied, runnable }, { copied: ['file-size.sh', 'git-guard.sh'], runnable: copied })
})

test('the columns the retro compares are columns of the table the stage records', () => {
  const recorded = headerOf(checks)
  const compared = [...read('skills/retro/environment.md').matchAll(/its `([A-Z][a-z ]+)` column/g)].map(([, column]) => column)

  assert.deepEqual({ compared: compared.length >= 2, unknown: compared.filter((column) => !recorded.includes(column)) }, { compared: true, unknown: [] })
})

test('the rule that stops a commit around the hooks is named as the script names it', () => {
  const [, rules] = read('skills/guardrails/git-guard.sh').match(/RULES=\(\n([\s\S]*?)\n\)/)
  const written = rules.split('\n').filter((line) => /^\s*['"]/.test(line))
  const names = written.flatMap((line) => line.match(/^\s*['"]([a-z-]+)\|/)?.[1] ?? [])
  const [, named] = skill.match(/\(rule `([a-z-]+)`\)/) ?? []

  assert.deepEqual({ named: names.includes(named), unread: written.length - names.length }, { named: true, unread: 0 }, `the stage names rule "${named}", and the script has ${names.join(', ')}`)
})

test('the variable that sets the ceiling of the size check is the one the script reads', () => {
  const [, variable] = checks.match(/`(FILE_SIZE_[A-Z_]+)`/) ?? []

  assert.ok(variable && read('skills/guardrails/file-size.sh').includes(`\${${variable}:-`), `the script does not read ${variable}`)
})

test('the stack guide writes the advice the size check prints, under the name the stage looks for', () => {
  const [, section] = checks.match(/the stack guide's \*\*([A-Z][a-z ]+)\*\*/) ?? []

  assert.ok(section && read('skills/generate-stack-guide/SKILL.md').includes(`**${section}:**`), `the stack guide has no "${section}"`)
})
