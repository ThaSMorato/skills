import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { RATCHETED_LISTS, REASONS_FILE, baseCommit, listAt, unexplainedRaises } from './list-ratchet.mjs'

// The two lists of exceptions (the documents over the size target, the lines copied on purpose) may only
// go down. `AGENTS.md` said so, and nine of fifteen numbers went up over one stack of pull requests with
// no review between them: prose did not hold it. A number that is higher than at the base branch, or an
// entry the base does not have, passes only with a reason written for that very number, where a
// reviewer reads it.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const readJson = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'))

describe('unexplainedRaises', () => {
  const refused = (lists) => unexplainedRaises({ reasons: {}, ...lists }).map(({ entry, from, to, problem }) => ({ entry, from, to, problem }))

  test('a number that stayed or went down needs no reason', () => {
    assert.deepEqual(refused({ base: { 'skills/a/SKILL.md': 12000, 'skills/b/SKILL.md': 11000 }, current: { 'skills/a/SKILL.md': 12000, 'skills/b/SKILL.md': 10500 } }), [])
  })

  test('an entry that left the list needs no reason', () => {
    assert.deepEqual(refused({ base: { 'skills/a/SKILL.md': 12000 }, current: {} }), [])
  })

  test('a number that went up with no reason is refused, with both numbers', () => {
    assert.deepEqual(refused({ base: { 'skills/a/SKILL.md': 12000 }, current: { 'skills/a/SKILL.md': 12300 } }), [
      { entry: 'skills/a/SKILL.md', from: 12000, to: 12300, problem: 'no reason written' },
    ])
  })

  test('an entry the base does not have is refused with no reason', () => {
    assert.deepEqual(refused({ base: {}, current: { 'skills/a/SKILL.md': 12300 } }), [{ entry: 'skills/a/SKILL.md', from: 'not listed', to: 12300, problem: 'no reason written' }])
  })

  test('a raise passes with a reason written for the number it has now', () => {
    const reasons = { 'skills/a/SKILL.md': { to: 12300, why: 'the delta section, which no other passage could give way to' } }

    assert.deepEqual(refused({ base: { 'skills/a/SKILL.md': 12000 }, current: { 'skills/a/SKILL.md': 12300 }, reasons }), [])
  })

  test('a reason written for another number does not cover a later raise', () => {
    const reasons = { 'skills/a/SKILL.md': { to: 12300, why: 'the delta section' } }

    assert.deepEqual(refused({ base: { 'skills/a/SKILL.md': 12000 }, current: { 'skills/a/SKILL.md': 12900 }, reasons }), [
      { entry: 'skills/a/SKILL.md', from: 12000, to: 12900, problem: 'its reason is for 12300, not for this number' },
    ])
  })

  test('a reason that says nothing is no reason', () => {
    const reasons = { 'skills/a/SKILL.md': { to: 12300, why: '  ' } }

    assert.deepEqual(refused({ base: { 'skills/a/SKILL.md': 12000 }, current: { 'skills/a/SKILL.md': 12300 }, reasons })[0].problem, 'its reason says nothing')
  })

  test('a reason left behind for a number that is no longer a raise is harmless', () => {
    const reasons = { 'skills/a/SKILL.md': { to: 12300, why: 'the delta section' } }

    assert.deepEqual(refused({ base: { 'skills/a/SKILL.md': 12300 }, current: { 'skills/a/SKILL.md': 12300 }, reasons }), [])
  })
})

describe('the base a branch is compared with', () => {
  let repo
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  const commit = (path, text, message) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true })
    writeFileSync(join(repo, path), text)
    git('add', '-A')
    git('-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', 'commit', '-q', '--no-verify', '-m', message)
    return git('rev-parse', 'HEAD')
  }

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'list-ratchet-'))
    git('init', '-q', '-b', 'main')
  })

  afterEach(() => rmSync(repo, { recursive: true, force: true }))

  test('a branch is compared with the commit it left main at', () => {
    const left = commit('scripts/doc-ceiling.json', '{"a.md": 1}', 'the list')
    git('checkout', '-q', '-b', 'feature')
    commit('scripts/doc-ceiling.json', '{"a.md": 2}', 'a raise')

    const sut = baseCommit({ cwd: repo, env: {} })

    assert.equal(sut, left)
  })

  test('a pull request is compared with the branch it targets', () => {
    commit('scripts/doc-ceiling.json', '{"a.md": 1}', 'the list')
    git('checkout', '-q', '-b', 'stack')
    const left = commit('scripts/doc-ceiling.json', '{"a.md": 2}', 'the stack')
    git('checkout', '-q', '-b', 'feature')
    commit('scripts/doc-ceiling.json', '{"a.md": 3}', 'a raise')

    const sut = baseCommit({ cwd: repo, env: { GITHUB_BASE_REF: 'stack' } })

    assert.equal(sut, left)
  })

  test('with no branch to compare with it refuses, and says what it looked for', () => {
    commit('scripts/doc-ceiling.json', '{"a.md": 1}', 'the list')
    git('branch', '-m', 'trunk')

    assert.throws(() => baseCommit({ cwd: repo, env: {} }), /no base to compare the lists with: none of origin\/main, main is a branch here/)
  })

  test('a list is read as it was at a commit', () => {
    const before = commit('scripts/doc-ceiling.json', '{"a.md": 1}', 'the list')
    commit('scripts/doc-ceiling.json', '{"a.md": 2}', 'a raise')

    const sut = listAt({ cwd: repo, commit: before, path: 'scripts/doc-ceiling.json' })

    assert.deepEqual(sut, { 'a.md': 1 })
  })

  test('a list the commit does not have yet is an empty one', () => {
    const before = commit('README.md', 'x', 'no list yet')

    const sut = listAt({ cwd: repo, commit: before, path: 'scripts/doc-ceiling.json' })

    assert.deepEqual(sut, {})
  })
})

// The check itself, on this repository. A checkout with no history cannot be compared: in CI that is a
// failure (the workflow fetches the history), and on a machine with no git it is said and skipped.
describe('the lists of this repository', () => {
  const base = (() => {
    try {
      return { commit: baseCommit({ cwd: root, env: process.env }) }
    } catch (error) {
      return { missing: error.message }
    }
  })()
  const incomparable = base.missing && !process.env.CI ? { skip: base.missing } : {}

  for (const list of RATCHETED_LISTS) {
    test(`no number of ${list} is higher than at the base without a reason for it`, incomparable, () => {
      assert.equal(base.missing, undefined, base.missing)
      const sut = unexplainedRaises({ base: listAt({ cwd: root, commit: base.commit, path: list }), current: readJson(list), reasons: readJson(REASONS_FILE)[list] ?? {} })

      assert.deepEqual(sut.map(({ entry, from, to, problem }) => `${entry}: ${from} -> ${to}, ${problem}`), [])
    })
  }
})
