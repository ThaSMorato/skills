import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { PR_ADDRESS_FIELD, reviewVoices } from './review-voices.mjs'

// The review a person does on the pull request is where the most is corrected, and no stage read it:
// the same comment could be written on every pull request. The retro reads what each human reviewer
// wrote on the pull requests in its scope, beside what the lenses found.

const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')

describe('reviewVoices', () => {
  let repo
  let asked
  const put = (path, text) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true })
    writeFileSync(join(repo, path), text)
  }
  const ticketWithPr = (feature, slug, url) => {
    put(`.scratch/${feature}/issues/${slug}.md`, `# ${slug.slice(0, 2)}: ${slug.slice(3)}\n`)
    put(`.scratch/${feature}/prs/${slug}.record.md`, `---\nkind: pr-record\nurl: ${url}\n---\n`)
  }
  // What `gh api --jq '... | tojson'` prints: gh writes a string raw, so each line is one object.
  const lines = (records) => records.map((record) => JSON.stringify(record)).join('\n')
  const github = (answers) => (command, args) => {
    asked.push(args[1])
    const answer = answers[args[1]]
    return answer === undefined ? { ok: true, stdout: '', stderr: '' } : typeof answer === 'string' ? { ok: false, stdout: '', stderr: answer } : { ok: true, stdout: lines(answer), stderr: '' }
  }
  const aComment = (fields = {}) => ({ user: 'ana', type: 'User', path: 'src/ledger.ts', line: 10, body: 'Use the money type here.', ...fields })
  const voices = (answers, scope = []) => reviewVoices({ cwd: repo, scope, run: github(answers) })

  beforeEach(() => {
    repo = realpathSync(mkdtempSync(join(tmpdir(), 'review-voices-')))
    spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: repo })
    asked = []
  })

  afterEach(() => rmSync(repo, { recursive: true, force: true }))

  test('what a reviewer wrote on a line of a pull request in scope is read, with who and where', () => {
    ticketWithPr('ledger', '01-read-model', 'https://github.com/acme/shop/pull/12')

    const sut = voices({ 'repos/acme/shop/pulls/12/comments': [aComment()] })

    assert.deepEqual(sut.prs, [
      { ticket: 'ledger/01-read-model', url: 'https://github.com/acme/shop/pull/12', comments: [{ reviewer: 'ana', path: 'src/ledger.ts', line: 10, body: 'Use the money type here.' }] },
    ])
  })

  test('the text of a review is a comment with no line, and a review that only approved says nothing', () => {
    ticketWithPr('ledger', '01-read-model', 'https://github.com/acme/shop/pull/12')

    const sut = voices({ 'repos/acme/shop/pulls/12/reviews': [{ user: 'ana', type: 'User', state: 'CHANGES_REQUESTED', body: 'Every handler repeats the same guard.' }, { user: 'rui', type: 'User', state: 'APPROVED', body: '' }] })

    assert.deepEqual(sut.prs[0].comments, [{ reviewer: 'ana', body: 'Every handler repeats the same guard.' }])
  })

  test('a bot is no reviewer: what it wrote is counted and left out', () => {
    ticketWithPr('ledger', '01-read-model', 'https://github.com/acme/shop/pull/12')

    const sut = voices({ 'repos/acme/shop/pulls/12/comments': [aComment({ user: 'linter', type: 'Bot' }), aComment({ user: 'coverage[bot]' }), aComment()] })

    assert.deepEqual({ reviewers: sut.reviewers, bots: sut.bots, kept: sut.prs[0].comments.length }, { reviewers: ['ana'], bots: 2, kept: 1 })
  })

  test('a pull request that is not on GitHub is said not to be read, and nothing is asked of GitHub', () => {
    ticketWithPr('ledger', '01-read-model', 'https://gitlab.com/acme/shop/-/merge_requests/7')

    const sut = voices({})

    assert.deepEqual({ notRead: sut.not_read, asked }, { notRead: [{ ticket: 'ledger/01-read-model', url: 'https://gitlab.com/acme/shop/-/merge_requests/7', reason: 'not a GitHub pull request' }], asked: [] })
  })

  test('a pull request GitHub refuses is recorded with the reason, and the others are still read', () => {
    ticketWithPr('ledger', '01-read-model', 'https://github.com/acme/shop/pull/12')
    ticketWithPr('ledger', '02-export', 'https://github.com/acme/shop/pull/13')

    const sut = voices({ 'repos/acme/shop/pulls/12/comments': 'gh: Not Found (HTTP 404)\nmore', 'repos/acme/shop/pulls/13/comments': [aComment()] })

    assert.deepEqual(
      { read: sut.prs.map(({ ticket }) => ticket), notRead: sut.not_read.map(({ ticket, reason }) => [ticket, reason]) },
      { read: ['ledger/02-export'], notRead: [['ledger/01-read-model', 'gh: Not Found (HTTP 404)']] },
    )
  })

  test('a ticket whose pull request was never opened has nothing to read', () => {
    ticketWithPr('ledger', '01-read-model', 'not opened')

    const sut = voices({})

    assert.deepEqual({ prs: sut.prs, notRead: sut.not_read }, { prs: [], notRead: [] })
  })

  test('only the tickets of the scope are read', () => {
    ticketWithPr('ledger', '01-read-model', 'https://github.com/acme/shop/pull/12')
    ticketWithPr('billing', '01-invoice', 'https://github.com/acme/shop/pull/20')

    voices({}, ['ledger'])

    assert.deepEqual(asked, ['repos/acme/shop/pulls/12/comments', 'repos/acme/shop/pulls/12/reviews'])
  })

  // The address this script reads is the field the pull request stage writes in its record.
  test('the address of a pull request is the field its stage records', () => {
    assert.match(readFileSync(join(pluginRoot, 'skills/pr/SKILL.md'), 'utf8'), new RegExp(`^${PR_ADDRESS_FIELD}: <`, 'm'))
  })
})
