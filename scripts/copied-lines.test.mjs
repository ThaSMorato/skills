import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { EXCEPTIONS_FILE, MIN_BYTES, checkCopiedLines } from './copied-lines.mjs'

// A passage written in two documents is edited in one and left behind in the other. Wave 01 took the
// copies out of the implement, the review and three commands, and nothing kept a paste from bringing
// them back. The rule sees a literal copy only: the same sense in other words is the review's to find.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const LONG_LINE = `A sentence long enough to count as a passage: ${'word '.repeat(MIN_BYTES / 5)}`.trim()

let repo
const put = (path, text) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true })
  writeFileSync(join(repo, path), text)
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'copied-lines-'))
})

afterEach(() => rmSync(repo, { recursive: true, force: true }))

describe('checkCopiedLines', () => {
  const refused = (exceptions = {}) => checkCopiedLines({ root: repo, exceptions }).map(({ line, documents, problem }) => ({ line, documents, problem }))
  const putInSkills = (...names) => names.forEach((name) => put(`skills/${name}/SKILL.md`, `# ${name}\n${LONG_LINE}\n`))

  test('a long line written in one document passes', () => {
    putInSkills('one')

    assert.deepEqual(refused(), [])
  })

  test('a long line written in two documents is refused, with both documents', () => {
    putInSkills('one')
    put('commands/tm-one.md', `${LONG_LINE}\n`)

    assert.deepEqual(refused(), [{ line: LONG_LINE, documents: ['commands/tm-one.md', 'skills/one/SKILL.md'], problem: 'copied' }])
  })

  test('a line under the length that counts may repeat', () => {
    const shortLine = 'x'.repeat(MIN_BYTES - 1)
    put('skills/one/SKILL.md', `${shortLine}\n`)
    put('skills/two/SKILL.md', `${shortLine}\n`)

    assert.deepEqual(refused(), [])
  })

  test('the same line under another indentation is the same line', () => {
    put('skills/one/SKILL.md', `${LONG_LINE}\n`)
    put('agents/one.md', `   ${LONG_LINE}\n`)

    assert.deepEqual(refused().map(({ problem }) => problem), ['copied'])
  })

  test('a line written twice in one document is not a copy between documents', () => {
    put('templates/one.md', `${LONG_LINE}\n\n${LONG_LINE}\n`)

    assert.deepEqual(refused(), [])
  })

  test('a listed line in as many documents as recorded passes', () => {
    putInSkills('one', 'two')

    assert.deepEqual(refused({ [LONG_LINE]: 2 }), [])
  })

  test('a listed line copied into one more document is refused', () => {
    putInSkills('one', 'two', 'three')

    assert.deepEqual(refused({ [LONG_LINE]: 2 }).map(({ problem }) => problem), ['spread'])
  })

  test('a listed line in fewer documents than recorded is refused: the number keeps slack', () => {
    putInSkills('one', 'two')

    assert.deepEqual(refused({ [LONG_LINE]: 3 }).map(({ problem }) => problem), ['shrank'])
  })

  test('a listed line left in one document is refused: its entry has nothing to allow', () => {
    putInSkills('one')

    assert.deepEqual(refused({ [LONG_LINE]: 2 }), [{ line: LONG_LINE, documents: ['skills/one/SKILL.md'], problem: 'single' }])
  })

  test('a refusal says where the line is and what to do about it', () => {
    putInSkills('one', 'two')

    const [{ message }] = checkCopiedLines({ root: repo, exceptions: {} })

    assert.deepEqual(
      { documents: message.includes('skills/one/SKILL.md, skills/two/SKILL.md'), advice: /Keep it in one document and point at it/.test(message) },
      { documents: true, advice: true },
    )
  })
})

test('no line of the plugin is written in two documents, but the listed ones, at their recorded number', () => {
  const exceptions = JSON.parse(readFileSync(join(root, EXCEPTIONS_FILE), 'utf8'))

  assert.deepEqual(checkCopiedLines({ root, exceptions }).map(({ message }) => message), [])
})
