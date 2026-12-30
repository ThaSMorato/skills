import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// How a project seeds a state, resets it and logs in a test account is found once, by the guidelines
// stage, and written in the router. The rows have names the stage asks the owner about by name, and a
// row the repo does not show carries a marker the stage looks for.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')

test('the router has the seed and reset rows the guidelines stage asks about by name, and a table of test accounts', () => {
  const template = read('templates/guidelines.md')
  const stage = read('commands/tm-guidelines.md')

  assert.deepEqual(
    {
      seed: /^\| Seed \|/m.test(template),
      reset: /^\| Reset the data \|/m.test(template),
      accounts: /\| Handle \| Role \| Password from \|/.test(template),
      askedByName: ['`Seed`', '`Reset the data`'].filter((row) => !stage.includes(row)),
    },
    { seed: true, reset: true, accounts: true, askedByName: [] },
  )
})

test('a row the generator could not fill carries the marker the guidelines stage asks the owner about', () => {
  const MARKER = '`to be established`'

  assert.deepEqual(
    { written: read('agents/guideline-generator.md').includes(MARKER), asked: read('commands/tm-guidelines.md').includes(MARKER) },
    { written: true, asked: true },
  )
})
