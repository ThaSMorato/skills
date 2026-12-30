import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync, execFileSync } from 'node:child_process'
import { mkdtempSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// The guardrails skill installs git-guard.sh as a Claude Code PreToolUse hook on Bash. It reads the
// hook's JSON from stdin; exit 2 blocks the call and its stderr is what the agent reads, exit 0 lets
// it run. These tests drive the script exactly as the hook does.

const script = join(dirname(fileURLToPath(import.meta.url)), '..', 'skills', 'guardrails', 'git-guard.sh')

function runHook(command, env = {}) {
  const input = JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } })
  return spawnSync('bash', [script], { input, encoding: 'utf8', env: { ...process.env, ...env } })
}

const blocked = [
  'git push',
  'git push --force origin main',
  'git -C ../other push origin HEAD',
  'git reset --hard HEAD~1',
  'git clean -fd',
  'git branch -D feature',
  'git checkout -- .',
  'git restore .',
  'git stash drop',
  'npm test && git push',
]

const allowed = [
  'git status',
  'git log --oneline -5',
  'git reset HEAD file.txt',
  'git branch -d merged-feature',
  'git checkout -b new-branch',
  'git restore --staged file.txt',
  'echo "git push is blocked here"',
  'npm run push-notifications',
]

for (const command of blocked) {
  test(`blocks: ${command}`, () => {
    const result = runHook(command)

    assert.equal(result.status, 2)
    assert.match(result.stderr, /blocked by the guardrails hook/)
  })
}

for (const command of allowed) {
  test(`allows: ${command}`, () => {
    assert.equal(runHook(command).status, 0)
  })
}

// The guard only looked at what followed the word `git` at the start of a command. A variable set
// before it, or an option between it and the subcommand, took any blocked command through.
test('BUG: a variable set before git takes a blocked command through', { skip: 'pinned the bug the next tests flip' }, () => {
  assert.equal(runHook('GIT_TRACE=1 git reset --hard').status, 0)
})

test('BUG: an option between git and the subcommand takes a blocked command through', { skip: 'pinned the bug the next tests flip' }, () => {
  assert.equal(runHook('git -c advice.detachedHead=false push').status, 0)
})

for (const command of ['GIT_TRACE=1 git reset --hard', 'A=1 B=2 git clean -fd', 'git -c advice.detachedHead=false push', 'git --no-pager -C ../other push origin HEAD']) {
  test(`blocks, whatever comes before the subcommand: ${command}`, () => {
    assert.equal(runHook(command).status, 2)
  })
}

// The hook is the check. A commit that skips it reaches the review with what the hook would have
// stopped, and an agent that meets a failing hook proposes exactly that.
const skipsTheHooks = [
  'git commit --no-verify -m fix',
  'git commit -n',
  'git commit -anm "a message"',
  'git commit -m "a message" -n',
  'git merge --no-verify feature',
  'HUSKY=0 git commit -m fix',
  'SKIP=eslint git commit -m fix',
  'export HUSKY=0 && git commit -m fix',
  'git -c core.hooksPath=/dev/null commit -m fix',
  'git config core.hooksPath /dev/null',
]

for (const command of skipsTheHooks) {
  test(`blocks a way around the hooks: ${command}`, () => {
    const result = runHook(command)

    assert.deepEqual({ status: result.status, rule: /rule: skip-hooks/.test(result.stderr) }, { status: 2, rule: true })
  })
}

const runsTheHooks = ['git commit -m "say -n and --no-verify in a message"', 'git commit --amend --no-edit', 'git commit -uno -m fix', 'git log -n 5', 'HUSKY=0 npm ci', 'git config core.hooksPath', 'git config --unset core.hooksPath']

for (const command of runsTheHooks) {
  test(`allows, since no hook is skipped: ${command}`, () => {
    assert.equal(runHook(command).status, 0)
  })
}

test('a push that skips the hooks stays blocked where pushing was allowed', () => {
  assert.equal(runHook('git push --no-verify origin feature', { GIT_GUARD_ALLOW: 'push' }).status, 2)
})

test('a dry-run push is not a way around the hooks', () => {
  assert.equal(runHook('git push -n origin feature', { GIT_GUARD_ALLOW: 'push' }).status, 0)
})

test('the way around the hooks is allowed back by its own name', () => {
  assert.equal(runHook('git commit --no-verify -m fix', { GIT_GUARD_ALLOW: 'skip-hooks' }).status, 0)
})

test('a variable that switches the hooks off is allowed back by the same name', () => {
  assert.equal(runHook('HUSKY=0 git commit -m fix', { GIT_GUARD_ALLOW: 'skip-hooks' }).status, 0)
})

test('what the agent reads about a skipped hook tells it to fix what the hook reports', () => {
  assert.match(runHook('git commit -n').stderr, /fix what the hook reports/)
})

test('a pattern can be allowed back through GIT_GUARD_ALLOW', () => {
  assert.equal(runHook('git push origin feature', { GIT_GUARD_ALLOW: 'push' }).status, 0)
})

test('without jq, python3 or node it still reads the command, and still skips quoted text', () => {
  const bin = mkdtempSync(join(tmpdir(), 'git-guard-'))
  for (const tool of ['bash', 'cat', 'sed']) {
    symlinkSync(execFileSync('which', [tool], { encoding: 'utf8' }).trim(), join(bin, tool))
  }
  const onlyCoreTools = { PATH: bin }

  assert.equal(runHook('git reset --hard', onlyCoreTools).status, 2)
  assert.equal(runHook('echo "git push"', onlyCoreTools).status, 0)
})
