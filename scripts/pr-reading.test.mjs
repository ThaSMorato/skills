import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// /tm-pr-map and /tm-pr leave a record beside what they write: how much attention the review
// deserves, and why. The retro's measuring script reads it from the record of a pull request, and a
// reviewer reads it from the body. These are the names of that record.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')

test('a map of a pull request is kept as a record of its own kind', () => {
  const sut = read('skills/pr-map/SKILL.md')

  assert.deepEqual({ output: sut.includes('`.scratch/pr-maps/<number or head>.md`'), kind: /^kind: pr-map$/m.test(sut) }, { output: true, kind: true })
})

// scripts/retro-measure.mjs reads `review_attention` from the record of a pull request.
test('the record of a pull request carries the door, the blast radius and the attention its body states', () => {
  const sut = read('skills/pr/SKILL.md')

  assert.deepEqual(
    {
      body: sut.includes('**Review attention:** <close | normal | light>'),
      record: ['door', 'blast_radius', 'review_attention'].filter((field) => !new RegExp(`^${field}: `, 'm').test(sut)),
    },
    { body: true, record: [] },
  )
})
