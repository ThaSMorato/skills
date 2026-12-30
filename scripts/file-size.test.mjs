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
// Rows git can match one by one, so a file moved and edited is still seen as the same file. Ten rows are 25 tokens.
const rows = (count) => Array.from({ length: count }, (_, row) => `row ${String(row).padStart(5, '0')}\n`).join('')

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

  test('BUG: a file renamed and grown past the ceiling passes', { skip: 'pinned the bug the next test flips' }, () => {
    committed('src/orders.ts', rows(30))
    git('mv', 'src/orders.ts', 'src/order-list.ts')
    stage('src/order-list.ts', rows(50))

    assert.equal(check().status, 0)
  })

  test('a file renamed and grown past the ceiling fails, under its new name', () => {
    committed('src/orders.ts', rows(30))
    git('mv', 'src/orders.ts', 'src/order-list.ts')
    stage('src/order-list.ts', rows(50))

    const sut = check()

    assert.deepEqual({ status: sut.status, named: /^src\/order-list\.ts: ~125 tokens, over the ceiling of 100 \(it was ~75\)/.test(sut.stderr) }, { status: 1, named: true })
  })

  test('a file that was already over the ceiling can be renamed without growing', () => {
    committed('src/legacy.ts', rows(60))
    git('mv', 'src/legacy.ts', 'src/legacy-orders.ts')

    assert.equal(check().status, 0)
  })

  test('a rename is seen whatever the repository sets for showing renames', () => {
    git('config', 'diff.renames', 'false')
    committed('src/legacy.ts', rows(60))
    git('mv', 'src/legacy.ts', 'src/legacy-orders.ts')

    assert.equal(check().status, 0)
  })

  test('a file staged beside a renamed one is still looked at', () => {
    committed('src/orders.ts', rows(30))
    git('mv', 'src/orders.ts', 'src/a-order-list.ts')
    stage('src/z-new.ts', rows(50))

    assert.match(check().stderr, /^src\/z-new\.ts: ~125 tokens/)
  })

  test('a renamed path with a space in it is read whole', () => {
    committed('src/old name.ts', rows(30))
    git('mv', 'src/old name.ts', 'src/new name.ts')
    stage('src/new name.ts', rows(50))

    assert.match(check().stderr, /^src\/new name\.ts: ~125 tokens/)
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
