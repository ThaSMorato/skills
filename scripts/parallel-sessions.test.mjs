import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Two sessions of the same project at once collide on the first thing they share: a port, a
// database, an env file. The project writes down how a second copy runs, in a page the guidelines
// stage writes and a session in a worktree reads; the coordinator asks a script for the worktree
// commands. These are the page's path and sections, and the script's command line.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const PAGE = 'docs/parallel-sessions.md'

test('the page for parallel sessions has one path for its writer, the router and the session that reads it', () => {
  const template = read('templates/parallel-sessions.md')

  assert.deepEqual(
    {
      sections: ['Ports', 'Database', 'Env file', 'Automations', '.scratch in a worktree'].filter((section) => !new RegExp(`^## \\d+\\. ${section.replace('.', '\\.')}`, 'm').test(template)),
      writer: read('agents/guideline-generator.md').includes(PAGE),
      routed: read('templates/guidelines.md').includes(PAGE),
      reader: read('skills/implement/first-run.md').includes(PAGE),
    },
    { sections: [], writer: true, routed: true, reader: true },
  )
})

// scripts/worktrees.mjs prints the commands only when its first word is `add`.
test('the coordinator asks the worktrees script for new worktrees with the subcommand it parses', () => {
  assert.match(read('skills/flow/parallelism.md'), /node "\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/worktrees\.mjs" add <ticket file>/)
})
