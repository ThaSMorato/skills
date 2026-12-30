import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { documentSteps, nextSteps, PRINTED_COMMANDS } from './flow-next.mjs'

// "What's next?" was asked 35 times in 28 sessions, and "is the slug the only argument?" 26 times. The
// answer is on disk: which tickets nothing blocks, where each one stopped, and the command that takes
// it one stage further, with its arguments.

const aTicket = (overrides = {}) => ({
  feature: 'ledger',
  slug: '01-read-model',
  title: 'read model',
  status: 'ready',
  blocked_by: [],
  design: false,
  plan: null,
  validation: null,
  progress: null,
  review: null,
  acceptance: null,
  pr: false,
  ...overrides,
})
const planned = { design: true, plan: { revision: 1 } }
const validated = { ...planned, validation: { status: 'clean', stale: false } }
const implemented = { ...validated, progress: { status: 'completed' } }
const CLEAN_SET = { status: 'clean' }
const stateOf = (...tickets) => ({ features: [{ feature: 'ledger', state: 'in progress', tickets_validation: CLEAN_SET, tickets }] })
const withSetVerdict = (tickets_validation, ...tickets) => ({ features: [{ ...stateOf(...tickets).features[0], tickets_validation }] })
const stepFor = (overrides) => nextSteps(stateOf(aTicket(overrides))).frontier[0]
const stepOfSet = (tickets_validation, overrides) => nextSteps(withSetVerdict(tickets_validation, aTicket(overrides))).frontier[0]
const commandFor = (overrides) => stepFor(overrides).command

describe('nextSteps', () => {
  describe('the command that takes a ticket one stage further', () => {
    test('a ticket with nothing yet is designed', () => {
      assert.equal(commandFor({}), '/tm-design 01-read-model')
    })

    // The ticket stage says a set is not ready for design until its validation is clean, and the
    // script sent its tickets on to design all the same.
    test('BUG: a ticket of a set with a dirty verdict is sent on to design', { skip: 'pinned the bug the next tests flip' }, () => {
      assert.equal(stepOfSet({ status: 'dirty' }).command, '/tm-design 01-read-model')
    })

    test('BUG: a ticket of a set that was never validated is sent on to design', { skip: 'pinned the bug the next tests flip' }, () => {
      assert.equal(stepOfSet(null).command, '/tm-design 01-read-model')
    })

    test('a ticket of a set that was never validated has the set validated first, by its feature', () => {
      assert.deepEqual(stepOfSet(null), { feature: 'ledger', ticket: '01-read-model', title: 'read model', stopped_at: 'tickets-validate', command: '/tm-tickets-validate ledger' })
    })

    test('a set with a dirty verdict goes back to the ticket stage, which revises against it', () => {
      assert.deepEqual({ stopped_at: stepOfSet({ status: 'dirty' }).stopped_at, command: stepOfSet({ status: 'dirty' }).command }, { stopped_at: 'tickets', command: '/tm-tickets ledger' })
    })

    test('a ticket already designed is past the gate of its set, whatever the verdict says now', () => {
      assert.equal(stepOfSet({ status: 'dirty' }, { design: true }).command, '/tm-plan 01-read-model')
    })

    test('a ticket with its node map is planned', () => {
      assert.equal(commandFor({ design: true }), '/tm-plan 01-read-model')
    })

    test('a plan with no verdict is validated', () => {
      assert.equal(commandFor(planned), '/tm-plan-validate 01-read-model')
    })

    test('a plan with a dirty verdict goes back to the plan, which revises against it', () => {
      assert.equal(commandFor({ ...planned, validation: { status: 'dirty', stale: false } }), '/tm-plan 01-read-model')
    })

    test('a plan edited after its verdict is validated again, whatever the verdict was', () => {
      const edited = [{ status: 'clean', stale: true }, { status: 'dirty', stale: true }].map((validation) => commandFor({ ...planned, validation }))

      assert.deepEqual(edited, ['/tm-plan-validate 01-read-model', '/tm-plan-validate 01-read-model'])
    })

    test('a clean plan is implemented, and stays there until its progress is completed', () => {
      const building = [validated, { ...validated, progress: { status: 'in_progress' } }].map(commandFor)

      assert.deepEqual(building, ['/tm-implement 01-read-model', '/tm-implement 01-read-model'])
    })

    test('a completed ticket is reviewed, then accepted, then given its pull request body', () => {
      const closing = [implemented, { ...implemented, review: { run: 1 } }, { ...implemented, review: { run: 1 }, acceptance: { verified_at: 'x' } }].map(commandFor)

      assert.deepEqual(closing, ['/tm-review 01-read-model', '/tm-acceptance 01-read-model', '/tm-pr 01-read-model'])
    })

    test('a ticket with its pull request body has no stage left: it waits for the merge, off the frontier', () => {
      const sut = nextSteps(stateOf(aTicket({ ...implemented, review: { run: 1 }, acceptance: { verified_at: 'x' }, pr: true })))

      assert.deepEqual({ frontier: sut.frontier, awaitingMerge: sut.awaiting_merge }, { frontier: [], awaitingMerge: [{ feature: 'ledger', ticket: '01-read-model', title: 'read model' }] })
    })

    test('a step says where the ticket stopped', () => {
      assert.equal(stepFor(planned).stopped_at, 'validate')
    })
  })

  describe('the frontier', () => {
    const blocker = (overrides) => aTicket(overrides)
    const waitingTicket = aTicket({ slug: '02-export', title: 'export', blocked_by: ['01'] })

    test('a ticket marked done is not on it, with or without a note after the word', () => {
      const sut = nextSteps(stateOf(aTicket({ status: 'done' }), aTicket({ slug: '02-export', status: 'done (PR #7)' })))

      assert.deepEqual(sut.frontier, [])
    })

    test('a ticket whose blocker is not done waits, and says on what', () => {
      const sut = nextSteps(stateOf(blocker({ ...validated, progress: { status: 'in_progress' } }), waitingTicket))

      assert.deepEqual(
        { frontier: sut.frontier.map(({ ticket }) => ticket), waiting: sut.waiting.map(({ ticket, waits_on }) => ({ ticket, waits_on })) },
        { frontier: ['01-read-model'], waiting: [{ ticket: '02-export', waits_on: [{ ticket: '01-read-model', state: 'in progress' }] }] },
      )
    })

    test('a ticket whose blockers are all done is on the frontier', () => {
      const sut = nextSteps(stateOf(blocker({ status: 'done' }), waitingTicket))

      assert.deepEqual({ frontier: sut.frontier.map(({ ticket }) => ticket), waiting: sut.waiting }, { frontier: ['02-export'], waiting: [] })
    })

    test('a blocker with no ticket file keeps the ticket waiting, and is named as it was written', () => {
      const sut = nextSteps(stateOf(aTicket({ blocked_by: ['09'] })))

      assert.deepEqual(sut.waiting[0].waits_on, [{ ticket: '09', state: 'no ticket file' }])
    })

    test('asked about one ticket, it answers for that ticket alone', () => {
      const sut = nextSteps(stateOf(aTicket(), aTicket({ slug: '03-totals' })), { only: '03-totals' })

      assert.deepEqual(sut.frontier.map(({ ticket }) => ticket), ['03-totals'])
    })
  })

  test('a feature whose tickets all finished and that no retro covers is owed one', () => {
    const sut = nextSteps({ features: [{ feature: 'ledger', state: 'awaiting-retro', tickets: [aTicket({ status: 'done' })] }] })

    assert.deepEqual(sut.retros, [{ feature: 'ledger', command: '/tm-retro ledger' }])
  })
})

describe('documentSteps', () => {
  let repo
  const put = (path, text) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true })
    writeFileSync(join(repo, path), text)
  }
  const living = (path, status) => put(path, `---\nkind: document\nstatus: ${status}\n---\n\n# Document\n`)

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'flow-next-'))
  })

  afterEach(() => rmSync(repo, { recursive: true, force: true }))

  test('a project with no living document has no document step: small work has none', () => {
    assert.deepEqual(documentSteps({ root: repo }), { next: null, dirty_validations: [] })
  })

  test('the first living document that is missing is the next one to write', () => {
    living('docs/product/prd.md', 'approved')

    assert.deepEqual(documentSteps({ root: repo }).next, { artifact: 'docs/architecture/hld.md', state: 'missing', command: '/tm-hld' })
  })

  test('a living document not yet approved comes before the ones after it, and waits on the owner', () => {
    living('docs/product/prd.md', 'approved')
    living('docs/architecture/hld.md', 'draft')

    assert.deepEqual(documentSteps({ root: repo }).next, { artifact: 'docs/architecture/hld.md', state: 'draft', command: null })
  })

  test('every living document approved: the document phase has no step left', () => {
    for (const path of ['docs/product/prd.md', 'docs/architecture/hld.md', 'docs/architecture/components.md', 'docs/features/README.md', 'docs/architecture/boundaries.md']) living(path, 'approved')

    assert.equal(documentSteps({ root: repo }).next, null)
  })

  test('a dirty pair names the stage that revises its target, which reads the verdict by itself', () => {
    put('docs/validation/prd-to-features.md', '---\nkind: doc-validation\npair: prd → features\nstatus: dirty\n---\n')
    put('docs/validation/hld-to-fdd-billing.md', '---\nkind: doc-validation\npair: hld → fdd\nstatus: dirty\n---\n')

    assert.deepEqual(documentSteps({ root: repo }).dirty_validations.map(({ revised_by }) => revised_by), ['/tm-fdd', '/tm-decompose'])
  })

  test('a dirty pair whose target no stage of the list writes names none', () => {
    put('docs/validation/adr-to-features.md', '---\nkind: doc-validation\npair: adr → notes\nstatus: dirty\n---\n')

    assert.equal(documentSteps({ root: repo }).dirty_validations[0].revised_by, null)
  })

  test('a dirty validation is listed with the command that validates its pair again', () => {
    put('docs/validation/prd-to-hld.md', '---\nkind: doc-validation\npair: prd → hld\nstatus: dirty\nopen_issues: 3\n---\n')
    put('docs/validation/hld-to-components.md', '---\nkind: doc-validation\npair: hld → components\nstatus: clean\nopen_issues: 0\n---\n')

    assert.deepEqual(documentSteps({ root: repo }).dirty_validations, [{ command: '/tm-doc-validate prd hld', revised_by: '/tm-hld', files: ['docs/validation/prd-to-hld.md'] }])
  })

  test('a pair with several dirty verdicts is one command, with every file it was written in', () => {
    for (const feature of ['billing', 'search']) put(`docs/validation/features-to-fdd-${feature}.md`, '---\nkind: doc-validation\npair: features → fdd\nstatus: dirty\n---\n')

    assert.deepEqual(documentSteps({ root: repo }).dirty_validations, [
      { command: '/tm-doc-validate features fdd', revised_by: '/tm-fdd', files: ['docs/validation/features-to-fdd-billing.md', 'docs/validation/features-to-fdd-search.md'] },
    ])
  })
})

// The script prints a command for the owner to type, and a stage's closing copies it. Both ends are in
// this repository: the name the script prints, and the command file the owner's harness loads by it.
describe('the commands the script prints', () => {
  const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')
  const read = (path) => readFileSync(join(pluginRoot, path), 'utf8')
  const stageSkillOf = (command) => command.match(/\$\{CLAUDE_PLUGIN_ROOT\}\/(skills\/[a-z-]+\/SKILL\.md)/)?.[1]
  const textOfStage = (name) => {
    const command = read(`commands/${name}.md`)
    const skill = stageSkillOf(command)
    return skill ? `${command}\n${read(skill)}` : command
  }

  test('each one is a command the plugin has', () => {
    assert.deepEqual(PRINTED_COMMANDS.filter((name) => !existsSync(join(pluginRoot, 'commands', `${name}.md`))), [])
  })

  // The hand-off section of `asking` is where a closing learns to copy the command from the script.
  test('each stage it can name next loads the skill that holds the hand-off', () => {
    assert.deepEqual(PRINTED_COMMANDS.filter((name) => !textOfStage(name).includes('`thasmorato-skills:asking`')), [])
  })

  test('the hand-off and the flow call the script by the subcommand it answers', () => {
    const call = 'scripts/flow-state.mjs" next'

    assert.deepEqual(['skills/asking/handoff.md', 'skills/flow/SKILL.md'].filter((path) => !read(path).includes(call)), [])
  })
})
