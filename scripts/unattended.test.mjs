import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// `unattended` is a word of a command's arguments: whoever starts a run nobody answers passes it, and
// the command's hint is where they learn it exists. The branch it selects is written once, in the
// `asking` skill, and what it leaves for the owner is written under a heading `/tm-pr` reads later.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const BRANCH = 'skills/asking/unattended.md'
const FLAGGED_HEADING = '## Flagged for the owner'
const read = (path) => readFileSync(join(root, path), 'utf8')
const commands = readdirSync(join(root, 'commands')).filter((file) => file.endsWith('.md')).map((file) => join('commands', file))
const hintOf = (command) => read(command).match(/^argument-hint: (.*)$/m)?.[1] ?? ''

test('a command takes `unattended` when, and only when, it reads the branch', () => {
  const takesTheWord = commands.filter((command) => hintOf(command).includes('[unattended]'))
  const readsTheBranch = commands.filter((command) => read(command).includes(`\${CLAUDE_PLUGIN_ROOT}/${BRANCH}`))

  assert.deepEqual({ some: takesTheWord.length > 0, takesTheWord }, { some: true, takesTheWord: readsTheBranch })
})

// Written by a stage of an unattended run into its record; read by /tm-pr, which opens the body with it.
test('what an unattended run leaves for the owner sits under the heading the pull request reads', () => {
  const holders = [BRANCH, 'skills/pr/SKILL.md'].filter((path) => read(path).includes(`\`${FLAGGED_HEADING}\``))

  assert.deepEqual(holders, [BRANCH, 'skills/pr/SKILL.md'])
})
