import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { flowState, resolveTicket, whatIsNext } from './flow-state.mjs'

// Where each ticket stands is in the frontmatter its stages wrote. Read mechanically, the matrix is
// the same for /tm-flow, /tm-retro and /tm-flow-report; read by a model out of prose, it drifts.

const sha256 = (text) => createHash('sha256').update(text).digest('hex')

describe('flowState and resolveTicket', () => {
  let parent
  let repo
  const git = (...args) => spawnSync('git', args, { cwd: repo, encoding: 'utf8' })
  const put = (path, text, root = repo) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  const ticket = (feature, slug) => put(`.scratch/${feature}/issues/${slug}.md`, `---\nkind: ticket\ntype: feature\ngear: small\nacs: 2\n---\n\n# ${slug.slice(0, 2)}: ${slug.slice(3)}\n\n## Metadata (required)\n- **Status:** ready\n`)
  const progress = (feature, slug, { status = 'in_progress', done = 1 } = {}, root = repo) =>
    put(`.scratch/${feature}/plans/${slug}/progress.md`, `---\nkind: progress\nslug: ${slug}\nstatus: ${status}\nsis_done: ${done}\nsis_total: 3\nescalations: 0\n---\n`, root)
  const ticketOf = (sut, feature, slug) => sut.features.find((entry) => entry.feature === feature).tickets.find((entry) => entry.slug === slug)
  const featureOf = (sut, feature) => sut.features.find((entry) => entry.feature === feature)

  beforeEach(() => {
    parent = realpathSync(mkdtempSync(join(tmpdir(), 'flow-state-')))
    repo = join(parent, 'shop')
    mkdirSync(repo)
    git('init', '-q', '-b', 'main')
    git('config', 'user.email', 'owner@example.com')
    git('config', 'user.name', 'Owner')
    git('config', 'commit.gpgsign', 'false')
    put('.gitignore', '.scratch\n')
    git('add', '.')
    git('commit', '-q', '-m', 'init')
  })

  afterEach(() => rmSync(parent, { recursive: true, force: true }))

  test('a ticket with only its issue file has every later cell empty', () => {
    ticket('ledger', '01-read-model')

    const sut = ticketOf(flowState({ cwd: repo }), 'ledger', '01-read-model')

    assert.deepEqual(
      { status: sut.status, design: sut.design, plan: sut.plan, validation: sut.validation, progress: sut.progress, review: sut.review, acceptance: sut.acceptance, worktree: sut.worktree },
      { status: 'ready', design: false, plan: null, validation: null, progress: null, review: null, acceptance: null, worktree: 'main' },
    )
  })

  test('the counts come from frontmatter as numbers and maps, never from the body', () => {
    ticket('ledger', '01-read-model')
    put('.scratch/ledger/reviews/01-read-model.md', '---\nkind: review\nfindings: 4\nby_severity: {critical: 0, high: 1, medium: 2, low: 1}\nlenses_run: [quality, tests]\n---\n\nfindings: 99\n')

    const sut = ticketOf(flowState({ cwd: repo }), 'ledger', '01-read-model')

    assert.deepEqual(
      { findings: sut.review.findings, severity: sut.review.by_severity, lenses: sut.review.lenses_run },
      { findings: 4, severity: { critical: 0, high: 1, medium: 2, low: 1 }, lenses: ['quality', 'tests'] },
    )
  })

  const SET_VERDICT = '.scratch/ledger/tickets-validation.md'
  const CLEAN = '---\nkind: tickets-validation\nstatus: clean\n---\n'

  test('what is next is read from the disk: the ticket nothing blocks, its command, and the one that waits', () => {
    ticket('ledger', '01-read-model')
    put('.scratch/ledger/design/01-read-model.md', '# Node map\n')
    put('.scratch/ledger/issues/02-export.md', '# 02: export\n\n## Metadata (required)\n- **Status:** ready\n\n## Blocked by (required)\n- 01 (the read model)\n')

    const sut = whatIsNext({ cwd: repo })

    assert.deepEqual(
      { frontier: sut.frontier.map(({ ticket, command }) => `${ticket}: ${command}`), waiting: sut.waiting.map(({ ticket, waits_on }) => `${ticket} on ${waits_on[0].ticket}`), documents: sut.documents.next },
      { frontier: ['01-read-model: /tm-plan 01-read-model'], waiting: ['02-export on 01-read-model'], documents: null },
    )
  })

  test('the next subcommand prints the answer as JSON, and names a ticket that does not exist on stderr', () => {
    ticket('ledger', '01-read-model')
    put(SET_VERDICT, CLEAN)
    const script = join(dirname(new URL(import.meta.url).pathname), 'flow-state.mjs')
    const run = (...args) => spawnSync('node', [script, 'next', ...args, '--root', repo], { encoding: 'utf8' })

    const found = run()
    const unknown = run('nope')

    assert.deepEqual(
      { command: JSON.parse(found.stdout).frontier[0].command, status: unknown.status, error: unknown.stderr.trim() },
      { command: '/tm-design 01-read-model', status: 1, error: '"nope" names 0 tickets' },
    )
  })

  test('asked about a ticket by a loose name, what is next answers for that one', () => {
    ticket('ledger', '01-read-model')
    ticket('ledger', '02-export')
    put(SET_VERDICT, CLEAN)

    assert.deepEqual(whatIsNext({ cwd: repo, text: 'export' }).frontier.map(({ command }) => command), ['/tm-design 02-export'])
  })

  test('a ticket set with no verdict on disk is validated before any of its tickets is designed', () => {
    ticket('ledger', '01-read-model')

    assert.deepEqual(whatIsNext({ cwd: repo }).frontier.map(({ command }) => command), ['/tm-tickets-validate ledger'])
  })

  test('a ticket set whose verdict on disk is dirty goes back to the ticket stage', () => {
    ticket('ledger', '01-read-model')
    put(SET_VERDICT, '---\nkind: tickets-validation\nstatus: dirty\n---\n')

    assert.deepEqual(whatIsNext({ cwd: repo }).frontier.map(({ command }) => command), ['/tm-tickets ledger'])
  })

  test('a word that is no subcommand is refused, with the ones the script answers', () => {
    const script = join(dirname(new URL(import.meta.url).pathname), 'flow-state.mjs')

    const sut = spawnSync('node', [script, 'nxt', '--root', repo], { encoding: 'utf8' })

    assert.deepEqual({ status: sut.status, error: sut.stderr.trim() }, { status: 1, error: '"nxt" is no subcommand of flow-state.mjs: it answers resolve, next, or the whole state with none' })
  })

  test('a name that fits two tickets is refused with both', () => {
    ticket('ledger', '01-read-model')
    ticket('ledger', '02-read-export')

    assert.throws(() => whatIsNext({ cwd: repo, text: 'read' }), /names 2 tickets: 01-read-model, 02-read-export/)
  })

  test('a round kept beside the review is not read as the review: the review is the latest round', () => {
    ticket('ledger', '01-read-model')
    put('.scratch/ledger/reviews/01-read-model.run-1.md', '---\nkind: review\nrun: 1\nfindings: 7\n---\n')
    put('.scratch/ledger/reviews/01-read-model.md', '---\nkind: review\nrun: 2\nfindings: 1\n---\n')

    const sut = ticketOf(flowState({ cwd: repo }), 'ledger', '01-read-model')

    assert.deepEqual({ run: sut.review.run, findings: sut.review.findings }, { run: 2, findings: 1 })
  })

  test('a second opinion in the other harness is read from its own file, beside the review', () => {
    ticket('ledger', '01-read-model')
    put('.scratch/ledger/reviews/01-read-model.md', '---\nkind: review\nopinion: first\nharness: claude-code\n---\n')
    put('.scratch/ledger/reviews/01-read-model.second-opinion.md', '---\nkind: review\nopinion: second\nharness: codex\nnot_in_first: 2\n---\n')

    const sut = ticketOf(flowState({ cwd: repo }), 'ledger', '01-read-model')

    assert.deepEqual({ first: sut.review.harness, second: sut.second_opinion }, { first: 'claude-code', second: { kind: 'review', opinion: 'second', harness: 'codex', not_in_first: 2 } })
  })

  test('a validation of an older version of the plan is stale', () => {
    ticket('ledger', '01-read-model')
    put('.scratch/ledger/plans/01-read-model/plan.md', 'plan v1\n')
    put('.scratch/ledger/plans/01-read-model/validation.md', `---\nkind: validation\nstatus: clean\nplan_sha256: ${sha256('plan v1\n')}\n---\n`)
    put('.scratch/ledger/plans/01-read-model/plan.md', 'plan v2\n')

    const sut = ticketOf(flowState({ cwd: repo }), 'ledger', '01-read-model')

    assert.deepEqual({ status: sut.validation.status, stale: sut.validation.stale }, { status: 'clean', stale: true })
  })

  test('a feature whose tickets all completed, with no retro yet, is awaiting its retro', () => {
    ticket('ledger', '01-read-model')
    progress('ledger', '01-read-model', { status: 'completed', done: 3 })

    assert.equal(featureOf(flowState({ cwd: repo }), 'ledger').state, 'awaiting-retro')
  })

  test('a feature a retro covers is no longer awaiting one', () => {
    ticket('ledger', '01-read-model')
    progress('ledger', '01-read-model', { status: 'completed', done: 3 })
    put('docs/retro/ledger.md', '---\nkind: retro\nscope: ledger\n---\n')

    assert.deepEqual(
      { state: featureOf(flowState({ cwd: repo }), 'ledger').state, retro: featureOf(flowState({ cwd: repo }), 'ledger').retro },
      { state: 'retro done', retro: 'docs/retro/ledger.md' },
    )
  })

  test('a retro scoped to a cycle covers the features it lists', () => {
    ticket('ledger', '01-read-model')
    progress('ledger', '01-read-model', { status: 'completed', done: 3 })
    put('docs/retro/2026-q4.md', '---\nkind: retro\nscope: 2026-Q4\nfeatures: [ledger]\n---\n')

    assert.deepEqual(
      { state: featureOf(flowState({ cwd: repo }), 'ledger').state, retro: featureOf(flowState({ cwd: repo }), 'ledger').retro },
      { state: 'retro done', retro: 'docs/retro/2026-q4.md' },
    )
  })

  test('a ticket that finished after the retro leaves its feature awaiting one', () => {
    ticket('ledger', '01-read-model')
    ticket('ledger', '02-export')
    progress('ledger', '01-read-model', { status: 'completed', done: 3 })
    put('docs/retro/ledger.md', '---\nkind: retro\nscope: ledger\nfeatures: [ledger]\ntickets: [ledger/01-read-model]\n---\n')
    progress('ledger', '02-export', { status: 'completed', done: 3 })

    assert.equal(featureOf(flowState({ cwd: repo }), 'ledger').state, 'awaiting-retro')
  })

  test('two retros that cover every ticket between them close the feature, and the later one is named', () => {
    ticket('ledger', '01-read-model')
    ticket('ledger', '02-export')
    progress('ledger', '01-read-model', { status: 'completed', done: 3 })
    progress('ledger', '02-export', { status: 'completed', done: 3 })
    put('docs/retro/2026-10-01-ledger.md', '---\nkind: retro\nfeatures: [ledger]\ntickets: [ledger/01-read-model]\n---\n')
    put('docs/retro/2026-11-01-ledger.md', '---\nkind: retro\nfeatures: [ledger]\ntickets: [ledger/02-export]\n---\n')

    assert.deepEqual(
      { state: featureOf(flowState({ cwd: repo }), 'ledger').state, retro: featureOf(flowState({ cwd: repo }), 'ledger').retro },
      { state: 'retro done', retro: 'docs/retro/2026-11-01-ledger.md' },
    )
  })

  test('a progress file from before the frontmatter is finished when its body says so', () => {
    ticket('ledger', '01-read-model')
    put('.scratch/ledger/plans/01-read-model/progress.md', '# Progress\n\n**Status:** completed\n')

    assert.equal(featureOf(flowState({ cwd: repo }), 'ledger').state, 'awaiting-retro')
  })

  const legacyProgress = (statusLine) => `# Progress\n\n${statusLine}\n\n### SI-1: the read model\n- **Status:** done\n\n### SI-2: the export\n- **Status:** pending\n`

  for (const statusLine of ['**Status:** In progress', '**Status:** `in_progress`', '- **Status:** escalated at SI-2']) {
    test(`a legacy progress file is as far as its own status line says, whatever its SIs say: ${statusLine}`, () => {
      ticket('ledger', '01-read-model')
      put('.scratch/ledger/plans/01-read-model/progress.md', legacyProgress(statusLine))

      assert.equal(featureOf(flowState({ cwd: repo }), 'ledger').state, 'in progress')
    })
  }

  test('a legacy progress file with no status line of its own is not finished by its first done SI', () => {
    ticket('ledger', '01-read-model')
    put('.scratch/ledger/plans/01-read-model/progress.md', '# Progress\n\n### SI-1: the read model\n- **Status:** done\n')

    assert.equal(featureOf(flowState({ cwd: repo }), 'ledger').state, 'in progress')
  })

  test('a legacy status written with a capital or in backticks still finishes the ticket', () => {
    ticket('ledger', '01-read-model')
    put('.scratch/ledger/plans/01-read-model/progress.md', legacyProgress('**Status:** `Completed`'))

    assert.equal(featureOf(flowState({ cwd: repo }), 'ledger').state, 'awaiting-retro')
  })

  test('the per-ticket artifacts of trim, tidy and walkthrough, and the per-feature ones, are read too', () => {
    ticket('ledger', '01-read-model')
    put('.scratch/ledger/trim/01-read-model.md', '---\nkind: trim\napplied: 2\n---\n')
    put('.scratch/ledger/tidy/01-read-model.md', '---\nkind: tidy\nreverted: 1\n---\n')
    put('.scratch/ledger/walkthrough/01-read-model.md', '---\nkind: walkthrough\nmissed: 3\n---\n')
    put('.scratch/ledger/tickets-validation.md', '---\nkind: tickets-validation\nseams: 4\n---\n')
    put('.scratch/ledger/diagnoses/slow-export.md', '---\nkind: diagnosis\nstatus: cause-found\nprobes: 5\n---\n')

    const feature = featureOf(flowState({ cwd: repo }), 'ledger')
    const sut = feature.tickets[0]

    assert.deepEqual(
      { trim: sut.trim.applied, tidy: sut.tidy.reverted, walkthrough: sut.walkthrough.missed, seams: feature.tickets_validation.seams, diagnoses: feature.diagnoses.map(({ status, probes }) => [status, probes]) },
      { trim: 2, tidy: 1, walkthrough: 3, seams: 4, diagnoses: [['cause-found', 5]] },
    )
  })

  test('a feature with one ticket still open is in progress', () => {
    ticket('ledger', '01-read-model')
    ticket('ledger', '02-export')
    progress('ledger', '01-read-model', { status: 'completed', done: 3 })

    assert.equal(featureOf(flowState({ cwd: repo }), 'ledger').state, 'in progress')
  })

  test('a ticket implemented in a worktree with a copy of .scratch is read from that worktree', () => {
    ticket('ledger', '02-export')
    const elsewhere = join(parent, 'shop-02-export')
    git('worktree', 'add', '-q', '-b', 'ledger/02-export', elsewhere, 'main')
    cpSync(join(repo, '.scratch'), join(elsewhere, '.scratch'), { recursive: true })
    progress('ledger', '02-export', { done: 2 }, elsewhere)

    const sut = ticketOf(flowState({ cwd: repo }), 'ledger', '02-export')

    assert.deepEqual({ worktree: sut.worktree, done: sut.progress.sis_done }, { worktree: elsewhere, done: 2 })
  })

  test('a loose slug resolves to the ticket it names', () => {
    ticket('ledger', '01-read-model')
    ticket('ledger', '02-export')

    assert.deepEqual(resolveTicket({ cwd: repo, text: 'export' }).map((match) => match.slug), ['02-export'])
  })

  test('a number two features share resolves to both, so the caller asks', () => {
    ticket('ledger', '01-read-model')
    ticket('catalog', '01-list-products')

    assert.deepEqual(resolveTicket({ cwd: repo, text: '01' }).map((match) => `${match.feature}/${match.slug}`), ['catalog/01-list-products', 'ledger/01-read-model'])
  })

  test('an exact slug wins over a partial match', () => {
    ticket('ledger', '02-export')
    ticket('ledger', '03-export-csv')

    assert.deepEqual(resolveTicket({ cwd: repo, text: '02-export' }).map((match) => match.slug), ['02-export'])
  })
})
