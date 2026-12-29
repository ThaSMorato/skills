import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { readSteering } from './steering-files.mjs'

// This repository's own instructions, for the two harnesses that edit it. Codex loads `AGENTS.md`;
// Claude Code loads `CLAUDE.md` and does not load an `AGENTS.md` on its own (probed on 2.1.358), so
// `AGENTS.md` holds the text and `CLAUDE.md` imports it. A sentence written in both would drift.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : '')

test('CLAUDE.md is the import of AGENTS.md and nothing else', () => {
  assert.deepEqual({ agents: read('AGENTS.md').trim() !== '', claude: read('CLAUDE.md').trim() }, { agents: true, claude: '@AGENTS.md' })
})

test('the instruction files cite no path the repository lacks', () => {
  assert.deepEqual(readSteering({ root }).stale, [])
})
