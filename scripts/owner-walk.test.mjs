import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { checkWalk, readWalk, runWalk, SUBCOMMANDS } from './owner-walk.mjs'

// Some steps only a person can do: a login on a third party's dashboard, a key that is shown once. A
// walk takes the owner through them in their own terminal and writes what they paste where the project
// reads it. The value never reaches the agent: the agent learns that it is there, that it has the right
// shape and that a real call accepts it.

const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')
// A made-up shape on purpose: a value shaped like a real provider's key is refused by secret scanners.
const SECRET = 'paykey_test_a1b2c3d4e5f6g7h8i9j0'

const step = (overrides = {}) => ({
  title: 'Create a restricted key',
  source: 'https://docs.example.com/keys',
  done_when: 'PAY_KEY is in .env.local',
  ...overrides,
})
const walkOf = (...steps) => ({ walk: 'Payment keys', env_file: '.env.local', steps })
const secretKey = { name: 'PAY_KEY', secret: true, format: '^paykey_test_[a-z0-9]{20,}$' }

// The owner's terminal, scripted: answers are given in the order the walk asks.
function terminal(answers) {
  const pending = [...answers]
  const seen = { said: [], opened: [], asked: [], askedHidden: [], order: [] }
  const answer = (list) => async (question) => {
    list.push(question)
    seen.order.push('asked')
    return pending.shift() ?? ''
  }
  const open = (url) => {
    seen.opened.push(url)
    seen.order.push('opened')
  }
  return { seen, io: { say: (text) => seen.said.push(text), open, ask: answer(seen.asked), askSecret: answer(seen.askedHidden) } }
}

describe('a walk through the steps only the owner can do', () => {
  let root
  const envFile = () => readFileSync(join(root, '.env.local'), 'utf8')
  const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'pipe' })

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'owner-walk-'))
  })

  afterEach(() => rmSync(root, { recursive: true, force: true }))

  describe('runWalk', () => {
    test('what the owner pastes is written to the env file', async () => {
      const { io } = terminal([SECRET, 'y'])

      await runWalk({ walk: walkOf(step({ capture: [secretKey] })), root, io })

      assert.equal(envFile(), `PAY_KEY=${SECRET}\n`)
    })

    test('the result names the variable that was written and never its value', async () => {
      const { io } = terminal([SECRET, 'y'])

      const sut = await runWalk({ walk: walkOf(step({ capture: [secretKey] })), root, io })

      assert.deepEqual(sut, { walk: 'Payment keys', steps: [{ title: 'Create a restricted key', status: 'done', written: ['PAY_KEY'] }] })
    })

    test('a variable the env file already has is replaced where it is, and the other lines stay', async () => {
      writeFileSync(join(root, '.env.local'), 'A=1\nPAY_KEY=old\nB=2\n')
      const { io } = terminal([SECRET, 'y'])

      await runWalk({ walk: walkOf(step({ capture: [secretKey] })), root, io })

      assert.equal(envFile(), `A=1\nPAY_KEY=${SECRET}\nB=2\n`)
    })

    test('BUG: a variable the env file exports gains a second line, and the old value stays', { skip: 'pinned the bug the next tests flip' }, async () => {
      writeFileSync(join(root, '.env.local'), 'export PAY_KEY=old\n')
      const { io } = terminal([SECRET, 'y'])

      await runWalk({ walk: walkOf(step({ capture: [secretKey] })), root, io })

      assert.equal(envFile(), `export PAY_KEY=old\nPAY_KEY=${SECRET}\n`)
    })

    test('a variable the env file exports is replaced where it is, and stays exported', async () => {
      writeFileSync(join(root, '.env.local'), 'A=1\nexport PAY_KEY=old\nB=2\n')
      const { io } = terminal([SECRET, 'y'])

      await runWalk({ walk: walkOf(step({ capture: [secretKey] })), root, io })

      assert.equal(envFile(), `A=1\nexport PAY_KEY=${SECRET}\nB=2\n`)
    })

    test('a secret is asked through the hidden entry, a public value through the plain one', async () => {
      const { io, seen } = terminal([SECRET, 'acct_1', 'y'])

      await runWalk({ walk: walkOf(step({ capture: [secretKey, { name: 'PAY_ACCOUNT' }] })), root, io })

      assert.deepEqual({ hidden: seen.askedHidden.length, plain: seen.asked.filter((question) => question.includes('PAY_ACCOUNT')).length }, { hidden: 1, plain: 1 })
    })

    test('a value of the wrong shape is asked again, and nothing the terminal shows repeats it', async () => {
      const { io, seen } = terminal(['paykey_live_wrong', SECRET, 'y'])

      await runWalk({ walk: walkOf(step({ capture: [secretKey] })), root, io })

      assert.deepEqual({ written: envFile(), echoed: [...seen.said, ...seen.askedHidden].some((text) => text.includes('paykey_live_wrong')) }, { written: `PAY_KEY=${SECRET}\n`, echoed: false })
    })

    test('an empty answer skips the step and writes nothing', async () => {
      const { io } = terminal(['', 'y'])

      const sut = await runWalk({ walk: walkOf(step({ capture: [secretKey] })), root, io })

      assert.deepEqual({ status: sut.steps[0].status, file: existsSync(join(root, '.env.local')) }, { status: 'skipped', file: false })
    })

    test('a step the owner does not confirm is skipped', async () => {
      const { io } = terminal(['n'])

      const sut = await runWalk({ walk: walkOf(step()), root, io })

      assert.equal(sut.steps[0].status, 'skipped')
    })

    test('each step is shown with its place in the walk, its source and how it is known done', async () => {
      const { io, seen } = terminal(['y', 'y'])

      await runWalk({ walk: walkOf(step({ do: ['Developers > API keys'] }), step({ title: 'Enable the webhook', source_gap: 'the page omits the signing secret' })), root, io })

      const shown = seen.said.join('\n')
      assert.deepEqual(
        ['Step 1 of 2: Create a restricted key', 'Step 2 of 2: Enable the webhook', 'https://docs.example.com/keys', 'the page omits the signing secret', 'Developers > API keys', 'PAY_KEY is in .env.local'].filter((text) => !shown.includes(text)),
        [],
      )
    })

    test('the page of a step is opened before anything is asked about it', async () => {
      const { io, seen } = terminal(['y'])

      await runWalk({ walk: walkOf(step({ open: 'https://dashboard.example.com/keys' })), root, io })

      assert.deepEqual({ opened: seen.opened, order: seen.order }, { opened: ['https://dashboard.example.com/keys'], order: ['opened', 'asked'] })
    })

    test('an env file git would commit is refused before the owner is asked anything', async () => {
      git('init', '-q')
      const { io, seen } = terminal([SECRET, 'y'])

      await assert.rejects(runWalk({ walk: walkOf(step({ capture: [secretKey] })), root, io }), /\.env\.local is not ignored by git/)
      assert.deepEqual(seen.askedHidden, [])
    })

    test('an env file git ignores is written', async () => {
      git('init', '-q')
      writeFileSync(join(root, '.gitignore'), '.env.local\n')
      const { io } = terminal([SECRET, 'y'])

      await runWalk({ walk: walkOf(step({ capture: [secretKey] })), root, io })

      assert.equal(envFile(), `PAY_KEY=${SECRET}\n`)
    })
  })

  describe('checkWalk', () => {
    const written = (text) => writeFileSync(join(root, '.env.local'), text)

    test('a variable that is there and has the right shape makes its step done', () => {
      written(`PAY_KEY=${SECRET}\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey] })), root })

      assert.deepEqual(sut.steps[0], { title: 'Create a restricted key', done_when: 'PAY_KEY is in .env.local', status: 'done', by: 'check', captures: [{ name: 'PAY_KEY', present: true, format: true }] })
    })

    test('nothing the check returns holds the value', () => {
      written(`PAY_KEY=${SECRET}\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey], check: 'printf "%s" "$PAY_KEY"', expect: 'something else' })), root })

      assert.equal(JSON.stringify(sut).includes(SECRET), false)
    })

    test('a variable that is missing leaves its step waiting', () => {
      written('OTHER=1\n')

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey] })), root })

      assert.deepEqual({ status: sut.steps[0].status, captures: sut.steps[0].captures, done: sut.done }, { status: 'waiting', captures: [{ name: 'PAY_KEY', present: false, format: false }], done: false })
    })

    test('a variable of the wrong shape leaves its step waiting', () => {
      written('PAY_KEY=paykey_live_wrong\n')

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey] })), root })

      assert.deepEqual(sut.steps[0].captures, [{ name: 'PAY_KEY', present: true, format: false }])
    })

    test('a quoted value is read without its quotes', () => {
      written(`PAY_KEY="${SECRET}"\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey] })), root })

      assert.equal(sut.steps[0].captures[0].format, true)
    })

    test('BUG: a line written with export is read as a variable that is missing', { skip: 'pinned the bug the next tests flip' }, () => {
      written(`export PAY_KEY=${SECRET}\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey] })), root })

      assert.deepEqual(sut.steps[0].captures, [{ name: 'PAY_KEY', present: false, format: false }])
    })

    test('BUG: a line with spaces around the equals sign is read as a variable that is missing', { skip: 'pinned the bug the next tests flip' }, () => {
      written(`PAY_KEY = ${SECRET}\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey] })), root })

      assert.deepEqual(sut.steps[0].captures, [{ name: 'PAY_KEY', present: false, format: false }])
    })

    test('BUG: a file with Windows line endings is read as empty', { skip: 'pinned the bug the next tests flip' }, () => {
      written(`PAY_KEY=${SECRET}\r\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey] })), root })

      assert.deepEqual(sut.steps[0].captures, [{ name: 'PAY_KEY', present: false, format: false }])
    })

    test('BUG: a failing call shows the secret of a line the check could not read', { skip: 'pinned the bug the next tests flip' }, () => {
      written(`export PAY_KEY=${SECRET}\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey], check: 'cat .env.local; exit 1' })), root })

      assert.equal(sut.steps[0].call.output.includes(SECRET), true)
    })

    test('a line written with export is read like any other', () => {
      written(`export PAY_KEY=${SECRET}\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey] })), root })

      assert.deepEqual(sut.steps[0].captures, [{ name: 'PAY_KEY', present: true, format: true }])
    })

    test('a file with Windows line endings is read', () => {
      written(`OTHER=1\r\nPAY_KEY=${SECRET}\r\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey] })), root })

      assert.deepEqual(sut.steps[0].captures, [{ name: 'PAY_KEY', present: true, format: true }])
    })

    test('spaces around the equals sign are not part of the name or of the value', () => {
      written(`PAY_KEY = ${SECRET}\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey] })), root })

      assert.deepEqual(sut.steps[0].captures, [{ name: 'PAY_KEY', present: true, format: true }])
    })

    test('a failing call hides the secret of a line written with export', () => {
      written(`export PAY_KEY=${SECRET}\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey], check: 'cat .env.local; exit 1' })), root })

      assert.deepEqual(sut.steps[0].call, { matched: false, output: 'export PAY_KEY=***' })
    })

    test('a failing call says nothing when a captured name could not be read from the env file', () => {
      written(`PAY_KEY: ${SECRET}\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey], check: 'cat .env.local; exit 1' })), root })

      assert.deepEqual(sut.steps[0].call, { matched: false, output_withheld: ['PAY_KEY', 'line 1 of the env file'] })
    })

    test('a failing call says nothing when a captured value was read with the wrong shape', () => {
      written(`PAY_KEY=${SECRET} # the test key\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey], check: 'cat .env.local; exit 1' })), root })

      assert.deepEqual(sut.steps[0].call, { matched: false, output_withheld: ['PAY_KEY', 'line 1 of the env file'] })
    })

    // The review of the fix above: the script read a line one way and the shell that ran the check
    // another, so what the check printed was not what the script hid.
    describe('a line the script and a shell read differently', () => {
      const SKIP = { skip: 'pinned the bug the next tests flip' }
      const NEIGHBOUR = 'neighbour_token_q1w2e3r4t5'
      const looselyShaped = { name: 'PAY_KEY', secret: true, format: 'paykey_test_' }
      const sourcedAndPrinted = (name) => `. ./.env.local; echo "401 key=$${name}"; exit 1`
      const callOf = (capture, check) => checkWalk({ walk: walkOf(step({ capture: [capture], check })), root }).steps[0].call

      test('BUG: a captured value with a comment on its line is printed', SKIP, () => {
        written(`PAY_KEY=${SECRET} # the test key\n`)

        assert.deepEqual(callOf(looselyShaped, sourcedAndPrinted('PAY_KEY')), { matched: false, output: `401 key=${SECRET}` })
      })

      test('BUG: the first value of a name written twice is printed', SKIP, () => {
        written(`PAY_KEY=${NEIGHBOUR}\nPAY_KEY=${SECRET}\n`)

        assert.deepEqual(callOf(secretKey, 'cat .env.local; exit 1'), { matched: false, output: `PAY_KEY=${NEIGHBOUR}\nPAY_KEY=***` })
      })

      test('BUG: a neighbour declared by the shell is printed', SKIP, () => {
        written(`declare -x OTHER_TOKEN=${NEIGHBOUR}\nPAY_KEY=${SECRET}\n`)

        assert.deepEqual(callOf(secretKey, sourcedAndPrinted('OTHER_TOKEN')), { matched: false, output: `401 key=${NEIGHBOUR}` })
      })

      test('BUG: a neighbour joined from two quoted pieces is printed', SKIP, () => {
        written(`OTHER_TOKEN=neighbour_"token_q1w2e3r4t5"\nPAY_KEY=${SECRET}\n`)

        assert.deepEqual(callOf(secretKey, sourcedAndPrinted('OTHER_TOKEN')), { matched: false, output: `401 key=${NEIGHBOUR}` })
      })

      test('a value with a comment on its line withholds the output, with the line that was not read', () => {
        written(`PAY_KEY=${SECRET} # the test key\n`)

        assert.deepEqual(callOf(looselyShaped, sourcedAndPrinted('PAY_KEY')), { matched: false, output_withheld: ['PAY_KEY', 'line 1 of the env file'] })
      })

      test('every value of a name written twice is hidden', () => {
        written(`PAY_KEY=${NEIGHBOUR}\nPAY_KEY=${SECRET}\n`)

        assert.deepEqual(callOf(secretKey, 'cat .env.local; exit 1'), { matched: false, output: 'PAY_KEY=***\nPAY_KEY=***' })
      })

      for (const [line, why] of [
        [`declare -x OTHER_TOKEN=${NEIGHBOUR}`, 'declared by the shell'],
        ['OTHER_TOKEN=neighbour_"token_q1w2e3r4t5"', 'joined from two pieces'],
        [`OTHER_TOKEN=${NEIGHBOUR};`, 'ended by a separator'],
        ['OTHER_TOKEN=$HOME/token', 'that a shell expands'],
        ['OTHER_TOKEN="-----BEGIN KEY-----', 'that runs over several lines'],
      ]) {
        test(`a neighbour ${why} withholds the output: ${line}`, () => {
          written(`${line}\nPAY_KEY=${SECRET}\n`)

          assert.deepEqual(callOf(secretKey, sourcedAndPrinted('OTHER_TOKEN')), { matched: false, output_withheld: ['line 1 of the env file'] })
        })
      }

      test('a comment line and an empty line are no line to read', () => {
        written(`# the keys of the test account\n\nPAY_KEY='${SECRET}'\n`)

        assert.deepEqual(callOf(secretKey, 'echo denied; exit 3'), { matched: false, output: 'denied' })
      })

      // A third reading found four more lines of that kind.
      test('BUG: a value left in a commented line is printed', SKIP, () => {
        written(`# PAY_KEY=${NEIGHBOUR}\nPAY_KEY=${SECRET}\n`)

        assert.deepEqual(callOf(secretKey, 'cat .env.local; exit 1'), { matched: false, output: `# PAY_KEY=${NEIGHBOUR}\nPAY_KEY=***` })
      })

      test('BUG: a value quoted with a space at its end is printed', SKIP, () => {
        written(`PAY_KEY="${SECRET} "\n`)

        assert.deepEqual(callOf(looselyShaped, 'echo "$PAY_KEY"; exit 1'), { matched: false, output: SECRET })
      })

      test('BUG: the half of a neighbour before a redirection is printed', SKIP, () => {
        written(`OTHER_TOKEN=neighbour_token>q1w2e3r4t5\nPAY_KEY=${SECRET}\n`)

        assert.deepEqual(callOf(secretKey, sourcedAndPrinted('OTHER_TOKEN')), { matched: false, output: '401 key=neighbour_token' })
      })

      test('BUG: a neighbour with a backslash in single quotes is printed in two halves', SKIP, () => {
        written(`OTHER_TOKEN='neighbour_token\\nq1w2e3r4t5'\nPAY_KEY=${SECRET}\n`)

        assert.deepEqual(callOf(secretKey, sourcedAndPrinted('OTHER_TOKEN')), { matched: false, output: '401 key=neighbour_token\nq1w2e3r4t5' })
      })

      test('a value left in a commented line is hidden with the others', () => {
        written(`# PAY_KEY=${NEIGHBOUR}\n  #export OTHER_TOKEN='${NEIGHBOUR}_b'\nPAY_KEY=${SECRET}\n`)

        assert.deepEqual(callOf(secretKey, 'cat .env.local; exit 1'), { matched: false, output: `# PAY_KEY=***\n  #export OTHER_TOKEN='***'\nPAY_KEY=***` })
      })

      test('a commented line is no variable of the env file', () => {
        written(`PAY_KEY=${SECRET}\n# PAY_KEY=${NEIGHBOUR}\n`)

        const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey], check: 'printf %s "$PAY_KEY"', expect: SECRET })), root })

        assert.deepEqual(sut.steps[0].call, { matched: true })
      })

      for (const [line, why] of [
        [`# OTHER_TOKEN=${NEIGHBOUR} and more`, 'commented out with words after it'],
        [`OTHER_TOKEN="${NEIGHBOUR} "`, 'quoted with a space at its end'],
        [`OTHER_TOKEN=' ${NEIGHBOUR}'`, 'quoted with a space at its start'],
        ['OTHER_TOKEN="neighbour  token_q1w2e3r4t5"', 'quoted with two spaces together'],
        ['OTHER_TOKEN="neighbour\ttoken_q1w2e3r4t5"', 'quoted with a tab'],
        ['OTHER_TOKEN=neighbour_token>q1w2e3r4t5', 'cut by a redirection'],
        ['OTHER_TOKEN=neighbour_token&q1w2e3r4t5', 'cut by an ampersand'],
        ['OTHER_TOKEN=neighbour_token|q1w2e3r4t5', 'cut by a pipe'],
        ['OTHER_TOKEN=neighbour_(token)_q1w2e3r4t5', 'with a parenthesis'],
        ["OTHER_TOKEN='neighbour_token\\nq1w2e3r4t5'", 'with a backslash in single quotes'],
      ]) {
        test(`a neighbour ${why} withholds the output: ${line}`, () => {
          written(`${line}\nPAY_KEY=${SECRET}\n`)

          assert.deepEqual(callOf(secretKey, 'cat .env.local; exit 1'), { matched: false, output_withheld: ['line 1 of the env file'] })
        })
      }

      test('a quoted value of several words, one space apart, is read and hidden', () => {
        written(`OTHER_TOKEN="neighbour token q1w2e3r4t5"\nPAY_KEY=${SECRET}\n`)

        assert.deepEqual(callOf(secretKey, sourcedAndPrinted('OTHER_TOKEN')), { matched: false, output: '401 key=***' })
      })
    })

    test('the output of one step is withheld for a name another step of the walk captures', () => {
      written('OTHER=1\n')

      const sut = checkWalk({ walk: walkOf(step({ check: 'echo denied; exit 3' }), step({ title: 'Second', capture: [secretKey] })), root })

      assert.deepEqual(sut.steps[0].call, { matched: false, output_withheld: ['PAY_KEY'] })
    })

    test('the real call of a step runs with the variables of the env file, and its answer decides', () => {
      written(`PAY_KEY=${SECRET}\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey], check: 'test -n "$PAY_KEY" && printf 200', expect: '200' })), root })

      assert.deepEqual({ status: sut.steps[0].status, call: sut.steps[0].call }, { status: 'done', call: { matched: true } })
    })

    test('a call that answers something else leaves the step waiting, with what it said', () => {
      written(`PAY_KEY=${SECRET}\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey], check: 'printf 401', expect: '200' })), root })

      assert.deepEqual({ status: sut.steps[0].status, call: sut.steps[0].call }, { status: 'waiting', call: { matched: false, output: '401' } })
    })

    test('a call with no expected answer passes when it exits zero, and fails when it does not', () => {
      written(`PAY_KEY=${SECRET}\n`)

      const sut = checkWalk({ walk: walkOf(step({ check: 'true' }), step({ title: 'Second', check: 'echo denied; exit 3' })), root })

      assert.deepEqual(sut.steps.map(({ status }) => status), ['done', 'waiting'])
    })

    test('a step with nothing to check is done only when the owner confirmed it in the walk', () => {
      const walk = walkOf(step({ title: 'Enable the webhook' }), step({ title: 'Invite the reviewer' }))

      const sut = checkWalk({ walk, root, confirmed: ['Enable the webhook'] })

      assert.deepEqual(sut.steps.map(({ status, by }) => `${status} by ${by}`), ['done by owner', 'waiting by owner'])
    })

    test('the walk is done when every step is', () => {
      written(`PAY_KEY=${SECRET}\n`)

      const sut = checkWalk({ walk: walkOf(step({ capture: [secretKey] }), step({ title: 'Enable the webhook' })), root, confirmed: ['Enable the webhook'] })

      assert.equal(sut.done, true)
    })
  })

  describe('readWalk', () => {
    const saved = (walk) => {
      writeFileSync(join(root, 'walk.json'), JSON.stringify(walk))
      return join(root, 'walk.json')
    }

    test('a written walk is read back as it was written', () => {
      const walk = walkOf(step({ capture: [secretKey] }))

      assert.deepEqual(readWalk(saved(walk)), walk)
    })

    for (const [missing, pattern] of [['source', /step "Create a restricted key" has no source/], ['done_when', /step "Create a restricted key" has no done_when/]]) {
      test(`a step with no ${missing} is refused, by name`, () => {
        const { [missing]: dropped, ...incomplete } = step()

        assert.throws(() => readWalk(saved(walkOf(incomplete))), pattern)
      })
    }

    test('a captured name that no env file would take is refused', () => {
      assert.throws(() => readWalk(saved(walkOf(step({ capture: [{ name: 'pay key' }] })))), /"pay key" is not a variable name/)
    })

    test('a shape that is not a regular expression is refused, naming the variable', () => {
      assert.throws(() => readWalk(saved(walkOf(step({ capture: [{ name: 'PAY_KEY', format: '([a-z' }] })))), /the format of PAY_KEY is not a regular expression/)
    })

    test('a walk that names no env file is refused when a step captures a value', () => {
      const { env_file: dropped, ...walk } = walkOf(step({ capture: [secretKey] }))

      assert.throws(() => readWalk(saved(walk)), /no env_file/)
    })
  })
})

test('the subcommands the stage calls are the ones the script has', () => {
  const stage = readFileSync(join(pluginRoot, 'skills/owner-steps/SKILL.md'), 'utf8')
  const called = [...new Set([...stage.matchAll(/owner-walk\.mjs>?" (\w+)/g)].map(([, subcommand]) => subcommand))].sort()

  assert.deepEqual(called, [...SUBCOMMANDS].sort())
})

// The stage records an owner's SI the way `/tm-implement` waits for it: the same mark in the plan, the
// same two fields in the progress block.
test('the stage records an owner step with the mark and the fields the implement stage waits for', () => {
  const read = (path) => readFileSync(join(pluginRoot, path), 'utf8')
  const stage = read('skills/owner-steps/SKILL.md')
  const waitedFor = ['`Done by: owner`', '`Status: done`', '**Evidence**']
  const written = ['`Done by: owner`', '`Status: done`', '**Evidence:**']

  assert.deepEqual(
    { implement: waitedFor.filter((name) => !read('skills/implement/preflight.md').includes(name)), stage: written.filter((name) => !stage.includes(name)) },
    { implement: [], stage: [] },
  )
})
