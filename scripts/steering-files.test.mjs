import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { readSteering } from './steering-files.mjs'

// The instructions an agent follows in a repo are spread over CLAUDE.md and AGENTS.md at several
// levels, path-scoped rules, stack guides and the guidelines router. Finding them all, and the
// references in them that point at nothing, is mechanical; judging two of them in contradiction is not.

describe('readSteering', () => {
  let repo
  const put = (path, text) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true })
    writeFileSync(join(repo, path), text)
  }
  const kinds = (sut) => sut.files.map(({ path, kind }) => `${kind} ${path}`)

  beforeEach(() => {
    repo = realpathSync(mkdtempSync(join(tmpdir(), 'steering-')))
  })

  afterEach(() => rmSync(repo, { recursive: true, force: true }))

  test('every steering file is found, at every level, and nothing under node_modules', () => {
    put('CLAUDE.md', '# root\n')
    put('apps/web/CLAUDE.md', '# web\n')
    put('apps/web/AGENTS.md', '# web\n')
    put('.claude/rules/react.md', '---\npaths:\n  - "apps/web/**/*.tsx"\n---\nLoad react-guide.\n')
    put('.claude/skills/react-guide/SKILL.md', '---\nname: react-guide\n---\n')
    put('docs/guidelines.md', '# router\n')
    put('node_modules/pkg/CLAUDE.md', '# vendored\n')

    assert.deepEqual(kinds(readSteering({ root: repo })), [
      'rule .claude/rules/react.md',
      'skill .claude/skills/react-guide/SKILL.md',
      'claude-md CLAUDE.md',
      'agents-md apps/web/AGENTS.md',
      'claude-md apps/web/CLAUDE.md',
      'guidelines docs/guidelines.md',
    ])
  })

  test('a rule carries the paths it is scoped to, written as a list or inline', () => {
    put('.claude/rules/react.md', '---\npaths:\n  - "apps/web/**/*.tsx"\n  - "apps/web/**/*.ts"\n---\n')
    put('.claude/rules/go.md', '---\npaths: ["services/**/*.go"]\n---\n')

    assert.deepEqual(
      readSteering({ root: repo }).files.map(({ path, paths }) => ({ path, paths })),
      [
        { path: '.claude/rules/go.md', paths: ['services/**/*.go'] },
        { path: '.claude/rules/react.md', paths: ['apps/web/**/*.tsx', 'apps/web/**/*.ts'] },
      ],
    )
  })

  test('a referenced path that does not exist is stale, with its line', () => {
    put('src/app.ts', '')
    put('CLAUDE.md', '# root\nRead `src/app.ts` first.\nThe API lives in `src/api/server.ts`.\n')

    assert.deepEqual(readSteering({ root: repo }).stale, [{ file: 'CLAUDE.md', line: 3, reference: 'src/api/server.ts' }])
  })

  test('a path is resolved from the repo root and from the file that cites it', () => {
    put('apps/web/src/main.tsx', '')
    put('apps/web/CLAUDE.md', 'Start at `src/main.tsx`.\n')

    assert.deepEqual(readSteering({ root: repo }).stale, [])
  })

  test('placeholders, globs, URLs, commands and flags are not references', () => {
    put('CLAUDE.md', 'Use `<feature>/plans/x.md`, `src/**/*.ts`, `https://example.com/a.md`, `pnpm test:unit`, `--max-warnings`, `${HOME}/x.md`.\n')

    assert.deepEqual(readSteering({ root: repo }).stale, [])
  })

  test('a rule whose paths match no file yet is unmatched, not stale: it may be for files still to come', () => {
    put('.claude/rules/billing.md', '---\npaths: ["src/billing/**/*.ts"]\n---\n')

    assert.deepEqual({ unmatched: readSteering({ root: repo }).unmatched, stale: readSteering({ root: repo }).stale }, { unmatched: [{ file: '.claude/rules/billing.md', paths: ['src/billing/**/*.ts'] }], stale: [] })
  })
})

// Codex reads AGENTS.md and Claude Code reads CLAUDE.md. Where a folder holds both, the two are meant
// to say the same thing, and the one nobody edited falls behind: a real global pair kept an old
// coverage rule on the side of the harness that writes the code.
describe('the pairs of CLAUDE.md and AGENTS.md', () => {
  let repo
  let home
  const put = (base, path, text) => {
    mkdirSync(dirname(join(base, path)), { recursive: true })
    writeFileSync(join(base, path), text)
  }
  const pairsOf = () => readSteering({ root: repo, home }).pairs

  beforeEach(() => {
    repo = realpathSync(mkdtempSync(join(tmpdir(), 'steering-')))
    home = realpathSync(mkdtempSync(join(tmpdir(), 'steering-home-')))
  })

  afterEach(() => {
    rmSync(repo, { recursive: true, force: true })
    rmSync(home, { recursive: true, force: true })
  })

  test('two files of one folder that say the same lines are a pair that is the same', () => {
    put(repo, 'apps/web/CLAUDE.md', '# Web\n- Run `pnpm test`.\n')
    put(repo, 'apps/web/AGENTS.md', '# Web\n- Run `pnpm test`.\n')

    assert.deepEqual(pairsOf(), [{ claude: 'apps/web/CLAUDE.md', agents: 'apps/web/AGENTS.md', state: 'same', only_claude: [], only_agents: [] }])
  })

  test('a line written in one and not in the other is reported on its side, with its line', () => {
    put(repo, 'CLAUDE.md', '# Root\n- Coverage is pragmatic.\n- Close the browser.\n')
    put(repo, 'AGENTS.md', '# Root\n- Everything is fully tested.\n')

    assert.deepEqual(pairsOf(), [
      {
        claude: 'CLAUDE.md',
        agents: 'AGENTS.md',
        state: 'diverges',
        only_claude: [{ line: 2, text: '- Coverage is pragmatic.' }, { line: 3, text: '- Close the browser.' }],
        only_agents: [{ line: 2, text: '- Everything is fully tested.' }],
      },
    ])
  })

  test('blank lines and the spaces around a line are no difference', () => {
    put(repo, 'CLAUDE.md', '# Root\n\n- Run the tests.  \n')
    put(repo, 'AGENTS.md', '# Root\n  - Run the tests.')

    assert.deepEqual(pairsOf().map(({ state }) => state), ['same'])
  })

  test('a file that imports the other cannot fall behind it, and is not compared', () => {
    put(repo, 'CLAUDE.md', '@AGENTS.md\n\n- A line for Claude Code only.\n')
    put(repo, 'AGENTS.md', '# Root\n- Run the tests.\n')

    assert.deepEqual(pairsOf(), [{ claude: 'CLAUDE.md', agents: 'AGENTS.md', state: 'imports', only_claude: [], only_agents: [] }])
  })

  test('a file that imports some other document is still compared with its pair', () => {
    put(repo, 'CLAUDE.md', '@docs/conventions.md\n- Run the tests.\n')
    put(repo, 'AGENTS.md', '- Run the tests.\n')

    assert.deepEqual(pairsOf().map(({ state, only_claude }) => ({ state, only_claude })), [{ state: 'diverges', only_claude: [{ line: 1, text: '@docs/conventions.md' }] }])
  })

  test('a pair diverges when the lines are missing on the side of CLAUDE.md alone', () => {
    put(repo, 'CLAUDE.md', '# Root\n')
    put(repo, 'AGENTS.md', '# Root\n- Run the tests.\n')

    assert.deepEqual(pairsOf().map(({ state, only_claude }) => ({ state, only_claude })), [{ state: 'diverges', only_claude: [] }])
  })

  test('a folder with one of the two files holds no pair', () => {
    put(repo, 'CLAUDE.md', '# Root\n')
    put(repo, 'apps/api/AGENTS.md', '# Api\n')

    assert.deepEqual(pairsOf(), [])
  })

  test('the global pair is compared too, each file where its harness reads it', () => {
    put(home, '.claude/CLAUDE.md', '- Coverage is pragmatic.\n')
    put(home, '.codex/AGENTS.md', '- Everything is fully tested.\n')

    assert.deepEqual(pairsOf(), [
      {
        claude: '~/.claude/CLAUDE.md',
        agents: '~/.codex/AGENTS.md',
        state: 'diverges',
        only_claude: [{ line: 1, text: '- Coverage is pragmatic.' }],
        only_agents: [{ line: 1, text: '- Everything is fully tested.' }],
      },
    ])
  })

  test('a machine with one global file has no global pair', () => {
    put(home, '.claude/CLAUDE.md', '- Coverage is pragmatic.\n')

    assert.deepEqual(pairsOf(), [])
  })
})
