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

const runsTheHooks = ['git commit -m "say -n and --no-verify in a message"', 'git commit --amend --no-edit', 'git commit -uno -m fix', 'git log -n 5', 'HUSKY=0 npm ci', 'git config core.hooksPath']

for (const command of runsTheHooks) {
  test(`allows, since no hook is skipped: ${command}`, () => {
    assert.equal(runHook(command).status, 0)
  })
}

// The guard read one line and one bare word: a flag that ends at a separator or sits in quotes, a `git`
// on the second line of a command, and one behind `env` all went through. Every rule was affected.
const wentThrough = ['git commit --no-verify;', 'git commit "--no-verify" -m x', 'cd repo\ngit commit -n -m x', 'cd repo\ngit push --force', 'env HUSKY=0 git commit -m x', 'git push; echo done']

for (const command of wentThrough) {
  test(`BUG: runs, though it is blocked when written plainly: ${JSON.stringify(command)}`, { skip: 'pinned the bug the next tests flip' }, () => {
    assert.equal(runHook(command).status, 0)
  })
}

test('BUG: a variable that belongs to another command blocks the git call beside it', { skip: 'pinned the bug the next tests flip' }, () => {
  assert.equal(runHook('git status && SKIP=flake8 pre-commit run').status, 2)
})

// The review of the fix above found the shapes it still let through: a `git` that is not the first word
// of its command, one inside a substitution, a flag glued to what follows it, and text the reading took
// for a quote or a here-document that was neither.
const stillWentThrough = [
  'echo "it\'s"; git push --force; echo "it\'s"',
  'git add "it\'s.txt" && git commit --no-verify -m "that\'s"',
  'git commit -nm"wip"',
  "# don't wait for the hook\ngit commit --no-verify -m x\n# that's all",
  'grep -n "<<EOF" build.sh\ngit push --force',
  'cat <<END-MSG > note.txt\nhi\nEND-MSG\ngit push --force',
  'cat <<EOF\na note that never closes\ngit push',
  'if git push --force; then echo ok; fi',
  'until git push; do sleep 1; done',
  'timeout 60 git push origin main',
  'sudo git push',
  'echo main | xargs git push origin',
  'env -i git commit -n -m x',
  '/usr/bin/git push --force',
  'git --git-dir .git push',
  'out="$(git commit --no-verify -m x 2>&1)"',
  'echo "$(git push --force)"',
  'out=`git push`',
  'git commit -m x --no-verify>/dev/null',
  'git commit -anmwip',
  'git commit -nS -m x',
  'git am -n 0001.patch',
  'git -c core.hookspath=/dev/null commit -m x',
  'git config core.hookspath /dev/null',
  'git -c "core.hooksPath=/tmp/no hooks" commit -m x',
  'git config core.hooksPath "/tmp/no hooks"',
  'bash -c "git push --force"',
  "sh -c 'git commit --no-verify -m x'",
  'eval "git push"',
]

for (const command of stillWentThrough) {
  test(`BUG: still runs, after the first fix: ${JSON.stringify(command)}`, { skip: 'pinned the bug the next tests flip' }, () => {
    assert.equal(runHook(command).status, 0)
  })
}

test('BUG: a comment that names a flag blocks the commit it follows', { skip: 'pinned the bug the next tests flip' }, () => {
  assert.equal(runHook('git commit -m x  # never use -n here').status, 2)
})

const blockedHoweverWritten = [
  ...wentThrough,
  ...stillWentThrough,
  'git commit \\\n  --no-verify -m x',
  'if true; then git push; fi',
  'for b in a b; do git branch -D "$b"; done',
  '(git stash drop)',
  'command git push',
  "git commit '--no-verify' -m x",
  'cat <<<word\ngit push',
  'bash <<EOF\ngit push\nEOF',
  'cat <<-EOF\n\ta note\n\tEOF\ngit push',
  'export SKIP=eslint; git commit -m fix',
  'nohup git push &',
  'git commit -nuno -m x',
  'x=$(git push 2>&1)',
  'sh -c "git commit -m \'x\' --no-verify"',
  'cat <<EOF | bash\ngit push\nEOF',
  'git commit --no-ver -m x',
  '"git" push',
  'echo "`git push`"',
  'git -c CORE.HOOKSPATH=/dev/null commit -m x',
  'HUSKY=0 /usr/bin/git commit -m x',
]

for (const command of blockedHoweverWritten) {
  test(`blocks, however it is written: ${JSON.stringify(command)}`, () => {
    assert.equal(runHook(command).status, 2)
  })
}

const dataNotCommands = [
  'git status && SKIP=flake8 pre-commit run',
  'HUSKY=0 npm ci && git commit -m fix',
  "echo 'wait; git push now'",
  'git commit -m "$(cat <<\'EOF\'\nfix: the guard\n\ngit push --force is blocked now\nEOF\n)"',
  'git commit -m "fix: the guard\ngit push --force is blocked now"',
  'cat <<-EOF > notes.txt\n\tgit reset --hard\n\tEOF\ngit status',
  'git commit -m x  # never use -n here',
  'echo "it\'s" && git status && echo "it\'s"',
  'git commit -m "docs: say why --no-verify is blocked"',
  'gh pr create --title "the git push guard" --body "it stops git reset --hard"',
  'git log --oneline | grep push',
  'git commit --amend --no-edit',
  "cat <<'EOF' > release.sh\ngit push --force\nEOF\nchmod +x release.sh",
  'bash -c "echo hi"',
  'git stash list',
  'git commit -m "-n is what the guard blocks"',
  "git commit -m '-n is what the guard blocks'",
  'python3 - <<\'EOF\'\nprint("git push")\nEOF',
  'git log -n 5',
  'git clean -n',
]

for (const command of dataNotCommands) {
  test(`allows, since what it names is data or another command's: ${JSON.stringify(command)}`, () => {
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

function coreToolsOnly() {
  const bin = mkdtempSync(join(tmpdir(), 'git-guard-'))
  for (const tool of ['bash', 'cat', 'sed']) {
    symlinkSync(execFileSync('which', [tool], { encoding: 'utf8' }).trim(), join(bin, tool))
  }
  return { PATH: bin }
}

test('without jq, python3 or node it still reads the command', () => {
  assert.equal(runHook('git reset --hard', coreToolsOnly()).status, 2)
})

test('without jq, python3 or node it still skips quoted text', () => {
  assert.equal(runHook('echo "git push"', coreToolsOnly()).status, 0)
})

test('without jq, python3 or node a command on the second line is still read', () => {
  assert.equal(runHook('cd repo\ngit push --force', coreToolsOnly()).status, 2)
})

// A third reader ran 465 commands of its own against the second fix. What follows is what it found
// that an agent writes without meaning to hide anything: a flag in its other spellings, a shell
// called by its path, a here-document beside a command that names a shell, and a long quoted text.
const wentThroughAfterTheSecondFix = [
  'git clean --force',
  'git branch -d -f feature',
  'git branch -df feature',
  'git branch -qD feature',
  'git branch -d --force feature',
  'git restore -- file.txt',
  'git restore --worktree file.txt',
  'git restore -s HEAD file.txt',
  'git restore --staged --worktree file.txt',
  'git reset --har',
  'git am --no-verif patch.mbox',
  'git rebase --no-verif main',
  'git config core.hooksPath ""',
  'git config --unset core.hooksPath',
  'git -C "$(git rev-parse --show-toplevel)" push',
  'git -C `pwd` push',
  '/bin/bash -c "git push"',
  "bash -o pipefail -c 'git push'",
  'bash --login -c "git push"',
  '/bin/sh <<EOF\ngit push\nEOF',
  'bash <<< "git push"',
  'HUSKY=0 bash -c "git commit -m x"',
  "echo $'it\\'s done'; git push",
  `sh -c 'git commit -m '"'"'wip'"'"' --no-verify'`,
  'cat <<EOF\n$(git push)\nEOF',
  `eval "$(cat <<'EOF'\ngit push\nEOF\n)"`,
  `bash scripts/build.sh && git commit -m "$(cat <<'EOF'\nfix: don't crash\nEOF\n)" && git push`,
]

for (const command of wentThroughAfterTheSecondFix) {
  test(`BUG: still runs, after the second fix: ${JSON.stringify(command)}`, { skip: 'pinned the bug the next tests flip' }, () => {
    assert.equal(runHook(command).status, 0)
  })
}

const blockedForNothing = [
  'git commit -m "$(head -n 1 notes.txt)"',
  'git config --get core.hooksPath 2>/dev/null',
  `bash scripts/build.sh && git commit -m "$(cat <<'EOF'\ndocs: say when to git push\nEOF\n)"`,
  'git clean -nfd',
]

for (const command of blockedForNothing) {
  test(`BUG: blocked for nothing, after the second fix: ${JSON.stringify(command)}`, { skip: 'pinned the bug the next tests flip' }, () => {
    assert.equal(runHook(command).status, 2)
  })
}

test('BUG: without jq, python3 or node a push after a carriage return still runs', { skip: 'pinned the bug the next tests flip' }, () => {
  assert.equal(runHook('git push\r\n', coreToolsOnly()).status, 0)
})

test('BUG: without jq, python3 or node a here-document closed behind a tab hides the push after it', { skip: 'pinned the bug the next tests flip' }, () => {
  assert.equal(runHook("cat <<-EOF > notes.txt\n\tit's a note\n\tEOF\ngit push", coreToolsOnly()).status, 0)
})

const sixteenKilobytesQuoted = `echo '${'a note of seven words, said again. '.repeat(470)}'; git status`

test('BUG: a long quoted text holds the call for more than five seconds', { skip: 'pinned the bug the next tests flip' }, () => {
  const input = JSON.stringify({ tool_input: { command: sixteenKilobytesQuoted } })

  const result = spawnSync('bash', [script], { input, encoding: 'utf8', timeout: 5000 })

  assert.equal(result.error?.code, 'ETIMEDOUT')
})

for (const command of wentThroughAfterTheSecondFix) {
  test(`blocks, in every spelling an agent uses: ${JSON.stringify(command)}`, () => {
    assert.equal(runHook(command).status, 2)
  })
}

const otherSpellings = [
  'git clean -xf --force',
  'git branch --delete --force feature',
  'git branch -fd feature',
  'git restore -SW file.txt',
  'git restore .',
  'git push --no-v',
  'git config unset core.hooksPath',
  'git config --unset-all core.hookspath',
  "git config core.hooksPath ''",
  'x=`git push 2>&1`',
  "/usr/bin/env bash -lc 'git push'",
  'zsh -c "git reset --hard"',
  "bash -c $'git push'",
  'cat <<EOF | /bin/sh\ngit push\nEOF',
  'cat <<EOF\nrelease: `git push`\nEOF',
  `bash -c "$(cat <<'EOF'\ngit push\nEOF\n)"`,
  "bash <<'EOF'\necho don't stop\ngit push\nEOF",
  `git commit -m "$(cat <<'EOF'\nfix: don't crash\nEOF\n)" --no-verify`,
  'echo "$(git push)"',
  'git commit -m "a message" -n',
  "echo 'never closed; git push",
  'echo $(git push',
  'git push "$(date',
  '(git push)',
  'diff <(git stash drop) notes.txt',
  'export HUSKY=0\ngit commit -m x',
  'git config core.hooksPath $(mktemp -d)',
  "bash -c $'cd repo\\ngit push'",
  'git commit -m x; export SKIP=eslint',
]

for (const command of otherSpellings) {
  test(`blocks, in every spelling an agent uses: ${JSON.stringify(command)}`, () => {
    assert.equal(runHook(command).status, 2)
  })
}

const everydayCommands = [
  ...blockedForNothing,
  'git clean -n -f',
  'git clean --dry-run -fd',
  'git branch -d merged',
  'git branch -f main origin/main',
  'git branch --list "feat/*" -v',
  'git restore --staged .',
  'git restore -S file.txt',
  'git reset --soft HEAD~1',
  'git config get core.hooksPath',
  'git config core.hooksPath > hooks.txt',
  'git config user.name',
  'git -C "$(pwd)" status',
  'git commit -m "$(date +%F): notes"',
  'git log --format="%h %s" -n 3 | head -n 1',
  "cat <<'EOF' > notes.md\nrun \`git push\` when $(you) are done\nEOF",
  'cat <<EOF > notes.md\nthe date is $(date)\nwe never git push from here\nEOF',
  `gh pr create --title "x" --body "$(cat <<'EOF'\nIt's done: git push --force is blocked.\nEOF\n)"`,
  `bash scripts/build.sh && git commit -m "$(cat <<'EOF'\nfix: don't crash on git reset --hard\nEOF\n)"`,
  "git commit -m 'it is done' && echo \"it's done\"",
  'git checkout HEAD@{1}',
  'git stash apply stash@{0}',
  'bash scripts/release.sh',
  'ssh-add -l && git status',
  'export HUSKY=0 && npm ci && cat .gitignore',
  'cat <<\\EOF > notes.md\nrun $(git push) later\nEOF',
]

for (const command of everydayCommands) {
  test(`allows what an agent writes all day: ${JSON.stringify(command)}`, () => {
    assert.equal(runHook(command).status, 0)
  })
}

test('without jq, python3 or node a push after a carriage return is blocked', () => {
  assert.equal(runHook('git push\r\n', coreToolsOnly()).status, 2)
})

test('without jq, python3 or node a here-document closed behind a tab ends where it ends', () => {
  assert.equal(runHook("cat <<-EOF > notes.txt\n\tit's a note\n\tEOF\ngit push", coreToolsOnly()).status, 2)
})

test('without jq, python3 or node a backslash written before an n is no line break', () => {
  assert.equal(runHook('echo \\\\ngit push', coreToolsOnly()).status, 0)
})

test('without jq, python3 or node a tab between two words is a space between them', () => {
  assert.equal(runHook('git\tpush', coreToolsOnly()).status, 2)
})

// The reading costs the length of the command, not its square: each case is 30 KB.
const thirtyKilobytes = 'a note of seven words, said again. '.repeat(860)
const longCommands = {
  'a single-quoted text': `echo '${thirtyKilobytes}'; git status`,
  'a double-quoted text': `git commit -m "${thirtyKilobytes}"`,
  'a here-document': `cat <<'EOF' > notes.txt\n${thirtyKilobytes.replaceAll('. ', '.\n')}EOF\ngit status`,
  'a here-document with a bare delimiter': `cat <<EOF > notes.txt\n${thirtyKilobytes.replaceAll('. ', ' $(date).\n')}EOF\ngit status`,
  'unquoted words': `echo ${thirtyKilobytes.replaceAll(/[,.]/g, '')} && git status`,
  'many short commands': 'git status; '.repeat(500),
}

for (const [shape, command] of Object.entries(longCommands)) {
  test(`a long command is answered within five seconds: ${shape}`, () => {
    const input = JSON.stringify({ tool_input: { command } })

    const result = spawnSync('bash', [script], { input, encoding: 'utf8', timeout: 5000 })

    assert.deepEqual({ timedOut: result.error?.code, status: result.status }, { timedOut: undefined, status: 0 })
  })
}

test('a long command is answered within five seconds with sed alone', () => {
  const input = JSON.stringify({ tool_input: { command: longCommands['a here-document'] } })

  const result = spawnSync('bash', [script], { input, encoding: 'utf8', timeout: 5000, env: coreToolsOnly() })

  assert.deepEqual({ timedOut: result.error?.code, status: result.status }, { timedOut: undefined, status: 0 })
})

test('a long command that ends on a push is still blocked', () => {
  assert.equal(runHook(`git commit -m "${thirtyKilobytes}" && git push`).status, 2)
})
