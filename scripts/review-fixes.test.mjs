import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// The review file is read after the review: by the plan of the next ticket, which looks for what was
// left unfixed, and by the retro. And the review reads work that is not committed yet from a manifest
// the implement stage writes. These are the names those hand-offs depend on.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const REVIEW = 'commands/tm-review.md'

test('every finding leaves the fix phase with an Outcome line in the review file', () => {
  assert.match(read(REVIEW), /`- \*\*Outcome:\*\* fixed /)
})

test('uncommitted work is reviewed from the manifest the implement stage writes', () => {
  const review = read(REVIEW)

  assert.deepEqual(
    {
      written: read('skills/implement/final-verification.md').includes('`manifest.txt`'),
      flag: review.includes('--worktree <manifest>'),
      flagNamedToTheOwner: read('skills/implement/final-verification.md').includes('--worktree .scratch/'),
      mode: /^mode: committed \| worktree$/m.test(review),
    },
    { written: true, flag: true, flagNamedToTheOwner: true, mode: true },
  )
})
