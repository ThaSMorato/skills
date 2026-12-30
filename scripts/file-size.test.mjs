import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// The guardrails skill offers file-size.sh as a pre-commit check: an agent writes long files, and a
// long file is one the next agent reads in pieces. It looks at the staged files only, counts a token
// as four bytes, and lets a file that was already too big be edited as long as it does not grow.

const script = join(dirname(fileURLToPath(import.meta.url)), '..', 'skills', 'guardrails', 'file-size.sh')
const CEILING = { FILE_SIZE_MAX_TOKENS: '100' }
const tokens = (count) => 'x'.repeat(count * 4)

describe('the file size check', () => {
  let repo
  const git = (...args) => execFileSync('git', args, { cwd: repo, stdio: 'pipe' })
  const write = (path, text) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true })
    writeFileSync(join(repo, path), text)
  }
  const stage = (path, text) => {
    write(path, text)
    git('add', path)
  }
  const committed = (path, text) => {
    stage(path, text)
    git('commit', '-q', '-m', 'before')
  }
  const check = (env = CEILING) => spawnSync('bash', [script], { cwd: repo, encoding: 'utf8', env: { ...process.env, ...env } })

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'file-size-'))
    git('init', '-q')
    git('config', 'user.email', 'test@example.com')
    git('config', 'user.name', 'Test')
    git('config', 'commit.gpgsign', 'false')
  })

  afterEach(() => rmSync(repo, { recursive: true, force: true }))

  test('a new staged file over the ceiling fails, named with its size and the ceiling', () => {
    stage('src/orders.ts', tokens(150))

    const sut = check()

    assert.deepEqual({ status: sut.status, named: /src\/orders\.ts: ~150 tokens, over the ceiling of 100/.test(sut.stderr) }, { status: 1, named: true })
  })

  test('a staged file under the ceiling passes, and nothing is printed', () => {
    stage('src/orders.ts', tokens(99))

    const sut = check()

    assert.deepEqual({ status: sut.status, said: sut.stderr }, { status: 0, said: '' })
  })

  test('a file that was already over the ceiling can be edited without growing', () => {
    committed('src/legacy.ts', tokens(300))
    stage('src/legacy.ts', `${tokens(299)}yyyy`)

    assert.equal(check().status, 0)
  })

  test('a file that was already over the ceiling fails when it grows, and the message says what it was', () => {
    committed('src/legacy.ts', tokens(300))
    stage('src/legacy.ts', tokens(320))

    const sut = check()

    assert.deepEqual({ status: sut.status, was: /~320 tokens, over the ceiling of 100 \(it was ~300\)/.test(sut.stderr) }, { status: 1, was: true })
  })

  test('a file changed in the working tree and not staged is not looked at', () => {
    write('src/orders.ts', tokens(150))

    assert.equal(check().status, 0)
  })

  test('what is staged is what is measured, whatever the working tree holds now', () => {
    stage('src/orders.ts', tokens(150))
    write('src/orders.ts', tokens(10))

    assert.equal(check().status, 1)
  })

  for (const generated of ['package-lock.json', 'dist/bundle.js', 'src/__snapshots__/orders.test.ts.snap', 'src/__snapshots__/orders.md', 'public/app.min.js']) {
    test(`a generated file is nobody's to split: ${generated}`, () => {
      stage(generated, tokens(5000))

      assert.equal(check().status, 0)
    })
  }

  test('a binary file is not counted', () => {
    stage('assets/logo.png', Buffer.concat([Buffer.from([0, 1, 2, 0]), Buffer.from(tokens(500))]))

    assert.equal(check().status, 0)
  })

  test('the advice is the one for the kind of file', () => {
    stage('src/orders.test.ts', tokens(150))
    stage('src/orders.ts', tokens(150))

    const lines = check().stderr.trim().split('\n')

    assert.deepEqual(
      { test: /orders\.test\.ts: .*one file per behavior/.test(lines.join('\n')), source: lines.some((line) => /src\/orders\.ts: .*a module of its own/.test(line)) },
      { test: true, source: true },
    )
  })

  test('every file over the ceiling is reported in one run', () => {
    stage('src/a.ts', tokens(150))
    stage('src/b.ts', tokens(150))

    assert.equal(check().stderr.trim().split('\n').filter((line) => /over the ceiling/.test(line)).length, 2)
  })

  test('with no ceiling given, the default is the one written at the top of the script', () => {
    stage('src/orders.ts', tokens(150))

    assert.equal(check({}).status, 0)
  })

  test('a staged path with a space in it is read whole', () => {
    stage('docs/long notes.md', tokens(150))

    assert.match(check().stderr, /docs\/long notes\.md: ~150 tokens/)
  })
})
