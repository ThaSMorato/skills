import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

// A lens that reports something another stage has to act on names where it goes: the line of the pull
// request body, the command that records a decision. Each of those names is written in two documents.

const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')
const read = (path) => readFileSync(join(pluginRoot, path), 'utf8')

// A comment that says why is the only record of a small decision. A diff that deletes it with the
// code reverts the decision in silence: the docs lens reports it, and the pull request names it.
test('the line the docs lens asks the pull request to carry is one the pull request body has', () => {
  const [, label] = read('agents/review-docs.md').match(/under \*\*([A-Z][a-z ]+)\*\*/) ?? []

  assert.deepEqual({ label, inTheBody: new RegExp(`^\\*\\*${label}:\\*\\*`, 'm').test(read('skills/pr/SKILL.md')) }, { label: 'Reverted decisions', inTheBody: true })
})

test('every command a review lens or a smell rule sends a decision to is a command the plugin has', () => {
  const senders = ['agents/review-docs.md', 'skills/code-smells/rules/comment-justifies-workaround.md']
  const sent = senders.flatMap((path) => [...read(path).matchAll(/`\/(tm-[a-z-]+)/g)].map(([, command]) => ({ path, command })))

  assert.deepEqual({ sent: sent.length > 1, unknown: sent.filter(({ command }) => !existsSync(join(pluginRoot, 'commands', `${command}.md`))) }, { sent: true, unknown: [] })
})
