import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// /retro and /flow-report compare the flow across plugin versions, models and harnesses, so every
// artifact they measure records which version, which model and which harness produced it. A producer
// that drops a field makes its numbers unattributable.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const producers = {
  'node-map': 'skills/ticket-design/SKILL.md',
  plan: 'skills/ticket-plan/PLAN-FORMAT.md',
  progress: 'skills/implement/first-run.md',
  validation: 'skills/plan-validate/SKILL.md',
  'tickets-validation': 'skills/tickets-validate/SKILL.md',
  'doc-validation': 'skills/doc-validate/SKILL.md',
  review: 'skills/change-review/review-file.md',
  trim: 'skills/trim/SKILL.md',
  tidy: 'skills/tidy/SKILL.md',
  diagnosis: 'skills/diagnose/SKILL.md',
  walkthrough: 'skills/walkthrough/SKILL.md',
  acceptance: 'skills/acceptance/SKILL.md',
  'test-audit': 'skills/test-audit/SKILL.md',
  'e2e-spec': 'templates/e2e-spec.md',
  'ui-audit': 'skills/ui-audit/SKILL.md',
  'ui-spec': 'templates/ui-spec.md',
  'design-system': 'templates/design-system.md',
  'meta-retro': 'templates/meta-retro.md',
  pr: 'skills/pr/SKILL.md',
  'steering-validation': 'skills/steering-validate/SKILL.md',
  'decision-map': 'templates/decision-map.md',
  'pr-map': 'skills/pr-map/SKILL.md',
}

// scripts/retro-measure.mjs groups its totals by these fields, and reads `instructions` for the
// sentinel check it prints per harness.
for (const [kind, path] of Object.entries(producers)) {
  test(`${kind} (${path}) records plugin_version, model, harness and the instruction sentinels next to its kind`, () => {
    const text = readFileSync(join(root, path), 'utf8')

    assert.match(text, new RegExp(`kind: ${kind}\\nplugin_version: .*\\nmodel: .*\\nharness: .*\\ninstructions: \\[`))
  })
}

// The four lines are copied into every document that writes an artifact, with how to fill each one.
// A copy that drifts makes two stages fill the same field two ways, and the retro reads both as one.
const HEADER_FIELDS = ['plugin_version', 'model', 'harness', 'instructions']
const markdownIn = (folder) => readdirSync(join(root, folder), { recursive: true }).filter((file) => file.endsWith('.md')).map((file) => join(folder, file))

function headersOf(path) {
  const lines = readFileSync(join(root, path), 'utf8').split('\n')
  const starts = lines.flatMap((line, index) => (line.startsWith(`${HEADER_FIELDS[0]}: `) ? [index] : []))

  return starts.map((index) => lines.slice(index, index + HEADER_FIELDS.length).join('\n'))
}

test('every document that writes the artifact header writes the same four lines, in the same order', () => {
  const written = ['skills', 'commands', 'agents', 'templates'].flatMap(markdownIn).flatMap((path) => headersOf(path).map((header) => ({ path, header })))
  const copiesOf = (header) => written.filter((copy) => copy.header === header).length
  const [canonical] = written.map((copy) => copy.header).sort((a, b) => copiesOf(b) - copiesOf(a))
  const namesTheFields = HEADER_FIELDS.every((field, index) => canonical.split('\n')[index].startsWith(`${field}: `))

  assert.deepEqual(
    { namesTheFields, drifted: written.filter((copy) => copy.header !== canonical).map((copy) => copy.path) },
    { namesTheFields: true, drifted: [] },
  )
})
