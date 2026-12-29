import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { EXCEPTIONS_FILE, READ_LIMIT_BYTES, TARGET_BYTES, checkCeiling, documentSizes } from './doc-ceiling.mjs'

// Every wave adds text to a stage and none removed any: sixteen source documents were past 10 KB and
// nothing said so. One read in Codex returns 40,000 bytes, so a document past that never arrives
// whole. The ceiling is a ratchet: a hard limit at what one read returns, a target below it, and a
// list of the documents over the target with the size each had, which can only go down.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const bytesOf = (bytes) => 'x'.repeat(bytes)

describe('checkCeiling', () => {
  let packageDir
  const put = (path, text) => {
    mkdirSync(dirname(join(packageDir, path)), { recursive: true })
    writeFileSync(join(packageDir, path), text)
  }
  const refused = (exceptions = {}) => checkCeiling({ packageDir, exceptions }).map(({ document, bytes, problem }) => ({ document, bytes, problem }))

  beforeEach(() => {
    packageDir = mkdtempSync(join(tmpdir(), 'doc-ceiling-'))
  })

  afterEach(() => rmSync(packageDir, { recursive: true, force: true }))

  test('a document at the target, off the list, passes', () => {
    put('skills/tm-small/SKILL.md', bytesOf(TARGET_BYTES))

    assert.deepEqual(refused(), [])
  })

  test('a document over the target and off the list is refused', () => {
    put('skills/tm-grown/SKILL.md', bytesOf(TARGET_BYTES + 1))

    assert.deepEqual(refused(), [{ document: 'commands/tm-grown.md', bytes: TARGET_BYTES + 1, problem: 'over-target' }])
  })

  test('a listed document at its recorded size passes, up to what one read returns', () => {
    put('skills/tm-flow/SKILL.md', bytesOf(READ_LIMIT_BYTES))

    assert.deepEqual(refused({ 'commands/tm-flow.md': READ_LIMIT_BYTES }), [])
  })

  test('a document over what one read returns is refused when it is off the list', () => {
    put('skills/tm-flow/SKILL.md', bytesOf(READ_LIMIT_BYTES + 1))

    assert.deepEqual(refused(), [{ document: 'commands/tm-flow.md', bytes: READ_LIMIT_BYTES + 1, problem: 'over-read-limit' }])
  })

  test('a document over what one read returns is refused when the list records that size', () => {
    put('skills/tm-flow/SKILL.md', bytesOf(READ_LIMIT_BYTES + 1))

    assert.deepEqual(refused({ 'commands/tm-flow.md': READ_LIMIT_BYTES + 1 }), [
      { document: 'commands/tm-flow.md', bytes: READ_LIMIT_BYTES + 1, problem: 'over-read-limit' },
    ])
  })

  test('a listed document larger than its recorded size is refused', () => {
    put('skills/tm-flow/SKILL.md', bytesOf(20_001))

    assert.deepEqual(refused({ 'commands/tm-flow.md': 20_000 }), [{ document: 'commands/tm-flow.md', bytes: 20_001, problem: 'grew' }])
  })

  test('a listed document that shrank is refused until its number comes down with it', () => {
    put('skills/tm-flow/SKILL.md', bytesOf(19_999))

    assert.deepEqual(refused({ 'commands/tm-flow.md': 20_000 }), [{ document: 'commands/tm-flow.md', bytes: 19_999, problem: 'shrank' }])
  })

  test('a listed document that is back inside the target is refused until its entry is removed', () => {
    put('skills/tm-flow/SKILL.md', bytesOf(TARGET_BYTES))

    assert.deepEqual(refused({ 'commands/tm-flow.md': 20_000 }), [{ document: 'commands/tm-flow.md', bytes: TARGET_BYTES, problem: 'inside-target' }])
  })

  test('a listed document the package no longer holds is refused until its entry is removed', () => {
    put('skills/tm-small/SKILL.md', bytesOf(100))

    assert.deepEqual(refused({ 'skills/implement/SKILL.md': 20_000 }), [{ document: 'skills/implement/SKILL.md', bytes: 0, problem: 'gone' }])
  })

  test('every refusal says the document, its measured size and what to do about it', () => {
    put('skills/tm-over/SKILL.md', bytesOf(READ_LIMIT_BYTES + 1))
    put('skills/tm-new/SKILL.md', bytesOf(12_000))
    put('skills/tm-grew/SKILL.md', bytesOf(15_000))
    put('skills/tm-shrank/SKILL.md', bytesOf(13_000))
    put('skills/tm-fixed/SKILL.md', bytesOf(9_000))

    const sut = checkCeiling({
      packageDir,
      exceptions: { 'commands/tm-grew.md': 14_000, 'commands/tm-shrank.md': 14_000, 'commands/tm-fixed.md': 14_000, 'commands/tm-gone.md': 14_000 },
    })

    assert.deepEqual(
      Object.fromEntries(sut.map(({ problem, message }) => [problem, message])),
      {
        'over-read-limit': `commands/tm-over.md: ${READ_LIMIT_BYTES + 1} bytes as Codex reads it, over the ${READ_LIMIT_BYTES} one read returns. Cut it or split it: no entry in ${EXCEPTIONS_FILE} lifts this limit.`,
        'over-target': `commands/tm-new.md: 12000 bytes as Codex reads it, over the ${TARGET_BYTES} target and not in ${EXCEPTIONS_FILE}. Cut it back to the target.`,
        grew: `commands/tm-grew.md: 15000 bytes as Codex reads it, over the 14000 recorded in ${EXCEPTIONS_FILE}. Cut it back, or raise the number to 15000 in this same diff, where the review sees it.`,
        shrank: `commands/tm-shrank.md: 13000 bytes as Codex reads it, under the 14000 recorded in ${EXCEPTIONS_FILE}. Lower the number to 13000.`,
        'inside-target': `commands/tm-fixed.md: 9000 bytes as Codex reads it, inside the ${TARGET_BYTES} target. Remove its entry from ${EXCEPTIONS_FILE}.`,
        gone: `commands/tm-gone.md: not in the package. Remove its entry from ${EXCEPTIONS_FILE}.`,
      },
    )
  })
})

describe('documentSizes', () => {
  let packageDir
  const put = (path, text) => {
    mkdirSync(dirname(join(packageDir, path)), { recursive: true })
    writeFileSync(join(packageDir, path), text)
  }

  beforeEach(() => {
    packageDir = mkdtempSync(join(tmpdir(), 'doc-ceiling-'))
  })

  afterEach(() => rmSync(packageDir, { recursive: true, force: true }))

  test('a source document copied into several entries is one document, at its largest copy', () => {
    put('skills/tm-implement/references/skills/implement/index.md', bytesOf(300))
    put('skills/tm-flow/references/skills/implement/index.md', bytesOf(300))
    put('agent-references/skills/implement/index.md', bytesOf(340))

    assert.deepEqual(documentSizes(packageDir), { 'skills/implement/SKILL.md': 340 })
  })

  test('each kind of document is named by the source file it was generated from', () => {
    put('skills/tm-plan/SKILL.md', bytesOf(10))
    put('skills/tm-setup/SKILL.md', bytesOf(20))
    put('skills/testing/SKILL.md', bytesOf(30))
    put('skills/testing/fundamentals.md', bytesOf(40))
    put('skills/tm-plan/references/skills/ticket-plan/PLAN-FORMAT.md', bytesOf(50))
    put('skills/tm-plan/references/templates/plan.md', bytesOf(60))
    put('agents/tm-prd-writer.toml', bytesOf(70))

    assert.deepEqual(documentSizes(packageDir), {
      'commands/tm-plan.md': 10,
      'adapters/codex/tm-setup.md': 20,
      'skills/testing/SKILL.md': 30,
      'skills/testing/fundamentals.md': 40,
      'skills/ticket-plan/PLAN-FORMAT.md': 50,
      'templates/plan.md': 60,
      'agents/prd-writer.md': 70,
    })
  })

  test('a file Codex runs or parses, not reads as a document, is not measured', () => {
    put('skills/tm-plan/references/scripts/flow-state.mjs', bytesOf(TARGET_BYTES + 1))
    put('skills/tm-plan/agents/openai.yaml', bytesOf(10))
    put('.codex-plugin/plugin.json', bytesOf(10))

    assert.deepEqual(documentSizes(packageDir), {})
  })

  test('a size is counted in bytes, not in characters', () => {
    put('skills/tm-plan/SKILL.md', 'é'.repeat(10))

    assert.deepEqual(documentSizes(packageDir), { 'commands/tm-plan.md': 20 })
  })
})

describe('the plugin itself', () => {
  const exceptions = JSON.parse(readFileSync(join(root, EXCEPTIONS_FILE), 'utf8'))

  test('no document is over the ceiling, and no recorded size keeps slack', () => {
    assert.deepEqual(checkCeiling({ packageDir: join(root, 'codex'), exceptions }).map(({ message }) => message), [])
  })

  test('every measured document is a source file', () => {
    assert.deepEqual(Object.keys(documentSizes(join(root, 'codex'))).filter((document) => !existsSync(join(root, document))), [])
  })
})
