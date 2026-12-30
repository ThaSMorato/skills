import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// What a plan is built from reaches it through files one stage writes and another opens: the
// reference of a library at the version the repo uses, the edge between two features, the hash of
// the request the tickets were cut from, the diagnosis of a bug, the review of the ticket before.
// Each test holds the name both ends use.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const LIBRARY_REFERENCE = 'docs/research/libraries/<library>@<version>.md'

test('a library reference has one path, for the stage that writes it and the agent that reads it', () => {
  assert.deepEqual(
    {
      template: existsSync(join(root, 'templates/library-reference.md')),
      written: read('skills/ticket-design/library-docs.md').includes(LIBRARY_REFERENCE),
      read: read('agents/researcher.md').includes(LIBRARY_REFERENCE),
    },
    { template: true, written: true, read: true },
  )
})

test('the decomposition has a field for what crosses an edge, and the decomposer fills it', () => {
  assert.deepEqual(
    { template: read('templates/decomposition.md').includes('(consumes: '), decomposer: read('agents/decomposer.md').includes('(consumes: ') },
    { template: true, decomposer: true },
  )
})

test('the request trace records the hash of the request, and the flow compares it', () => {
  assert.deepEqual(
    { recorded: read('commands/tm-tickets.md').includes('source_sha256'), checked: read('skills/flow/SKILL.md').includes('source_sha256') },
    { recorded: true, checked: true },
  )
})

test('the plan looks for a diagnosis where the diagnose stage writes it', () => {
  const DIAGNOSES = '.scratch/<feature-slug>/diagnoses/'

  assert.deepEqual(
    { written: read('skills/diagnose/SKILL.md').includes(DIAGNOSES), read: read('skills/ticket-plan/SKILL.md').includes(DIAGNOSES) },
    { written: true, read: true },
  )
})

test('the plan looks for the earlier reviews where the review stage writes them', () => {
  const REVIEWS = '.scratch/<feature-slug>/reviews/'

  assert.deepEqual(
    { written: read('skills/change-review/SKILL.md').includes(`${REVIEWS}<NN>-<slug>.md`), read: read('skills/ticket-plan/SKILL.md').includes(`${REVIEWS}<NN>-<slug>.md`) },
    { written: true, read: true },
  )
})
