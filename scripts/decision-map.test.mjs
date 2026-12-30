import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { decidedElsewhere, decidedNotCited, evolutionsLeftOut, frontier, inProgress, openElsewhere, SUBCOMMANDS } from './decision-map.mjs'

// An effort too big for one session, with a path not yet clear, needs one place that says what is
// decided, what is open and what is still fog. The decisions live in the documents they bind; the map
// is their index, so collecting the open ones from those documents is mechanical, and so is the
// frontier: the open decisions nothing open still blocks.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const script = join(root, 'scripts', 'decision-map.mjs')
const read = (path) => readFileSync(join(root, path), 'utf8')

const aMap = (rows) =>
  [
    '# Decision map: checkout',
    '',
    '## Open decisions',
    '| Id | Decision | Type | Blocks | Blocked by |',
    '|---|---|---|---|---|',
    ...rows.map((row) => `| ${row.join(' | ')} |`),
    '',
    '## Fog',
    '- whether refunds need their own flow',
  ].join('\n')

const aMapWithSessions = (rows) => aMap(rows).replace('| Blocked by |', '| Blocked by | In progress |').replace('|---|---|---|---|---|', '|---|---|---|---|---|---|')

describe('frontier', () => {
  // Two sessions can each take a decision of the frontier. The one a session took is marked with the
  // day, so the next session is not offered the same question.
  test('a decision another session took is off the frontier', () => {
    const sut = frontier(aMapWithSessions([['D-1', 'Which provider', 'conversation', '', 'nothing', '2026-12-29'], ['D-2', 'Card form layout', 'prototype', '', 'nothing', '']]))

    assert.deepEqual(sut.map(({ id }) => id), ['D-2'])
  })

  test('a decision in progress still blocks what waits for it', () => {
    const sut = frontier(aMapWithSessions([['D-1', 'Which provider', 'conversation', 'D-2', 'nothing', '2026-12-29'], ['D-2', 'Card form layout', 'prototype', '', 'D-1', '']]))

    assert.deepEqual(sut, [])
  })

  test('the decisions in progress are listed with the day they were taken', () => {
    const sut = inProgress(aMapWithSessions([['D-1', 'Which provider', 'conversation', '', 'nothing', '2026-12-29'], ['D-2', 'Card form layout', 'prototype', '', 'nothing', '']]))

    assert.deepEqual(sut, [{ id: 'D-1', decision: 'Which provider', type: 'conversation', since: '2026-12-29' }])
  })

  test('a map written before sessions were marked has nothing in progress', () => {
    assert.deepEqual(inProgress(aMap([['D-1', 'Which provider', 'research', '', 'nothing']])), [])
  })

  test('an open decision with nothing blocking it is on the frontier, with its type', () => {
    const sut = frontier(aMap([['D-1', 'Which payment provider', 'research', 'D-2', 'nothing']]))

    assert.deepEqual(sut, [{ id: 'D-1', decision: 'Which payment provider', type: 'research' }])
  })

  test('a decision blocked by another open one waits', () => {
    const sut = frontier(aMap([['D-1', 'Which provider', 'research', 'D-2', '-'], ['D-2', 'Card form layout', 'prototype', '', 'D-1']]))

    assert.deepEqual(sut.map(({ id }) => id), ['D-1'])
  })

  test('a blocker that is no longer an open row has been decided, so the decision is free', () => {
    const sut = frontier(aMap([['D-2', 'Card form layout', 'prototype', '', 'D-1']]))

    assert.deepEqual(sut.map(({ id }) => id), ['D-2'])
  })

  test('a map with no open decisions has an empty frontier', () => {
    assert.deepEqual(frontier('# Decision map\n\n## Decided\n- **D-1** (2026-10-30): Stripe\n'), [])
  })
})

describe('openElsewhere', () => {
  let repo
  const put = (path, text) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true })
    writeFileSync(join(repo, path), text)
  }

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'decision-map-'))
  })

  afterEach(() => rmSync(repo, { recursive: true, force: true }))

  test('collects the open questions of the effort and every Needs Input, with file and line', () => {
    put('.scratch/checkout/brief.md', '# Brief\n\n## Open questions / Needs Input (required)\n- Who approves a refund over the limit?\n- [ ] Do guests check out?\n\n## Scope\n- not this\n')
    put('docs/features/cart/fdd.md', '# FDD\n\n> [!CAUTION]\n> Needs Input: the session timeout\n')

    assert.deepEqual(openElsewhere({ root: repo, effort: 'checkout' }), [
      { file: '.scratch/checkout/brief.md', line: 4, text: 'Who approves a refund over the limit?' },
      { file: '.scratch/checkout/brief.md', line: 5, text: 'Do guests check out?' },
      { file: 'docs/features/cart/fdd.md', line: 4, text: 'the session timeout' },
    ])
  })

  test('another effort, the map itself, comments and sent questionnaires are not open decisions', () => {
    put('.scratch/other/brief.md', '## Open questions\n- not this effort\n')
    put('.scratch/checkout/decision-map.md', '> Needs Input: the map lists, it is not a source\n')
    put('docs/product/prd.md', '<!--\n> Needs Input: a template comment\n-->\n')
    put('docs/questionnaires/2026-10-30-pm.md', '> Needs Input: asked out, not open here\n')

    assert.deepEqual(openElsewhere({ root: repo, effort: 'checkout' }), [])
  })

  test('what was decided outside the map is listed mechanically: the Decided markers and the ADRs, wherever they live', () => {
    put('docs/research/payment-provider.md', '# Which provider\n\n> [!NOTE]\n> Decided: Stripe, accepted by the owner.\n')
    put('docs/adr/0001-no-stored-cards.md', '---\nstate: accepted\n---\n# ADR-0001: We do not store cards\n')
    put('.scratch/checkout/brief.md', '> Decided: guests check out without an account.\n')
    put('.scratch/other/brief.md', '> Decided: not this effort\n')

    assert.deepEqual(decidedElsewhere({ root: repo, effort: 'checkout' }), [
      { file: '.scratch/checkout/brief.md', line: 1, text: 'guests check out without an account.' },
      { file: 'docs/adr/0001-no-stored-cards.md', line: 4, text: 'ADR-0001: We do not store cards (accepted)' },
      { file: 'docs/research/payment-provider.md', line: 4, text: 'Stripe, accepted by the owner.' },
    ])
  })

  test('the command line prints the frontier of the effort map and what is open elsewhere', () => {
    put('.scratch/checkout/decision-map.md', aMap([['D-1', 'Which provider', 'research', '', 'nothing']]))
    put('.scratch/checkout/brief.md', '## Open questions\n- Guests?\n')

    const run = spawnSync('node', [script, 'frontier', '--effort', 'checkout', '--root', repo], { encoding: 'utf8' })

    assert.deepEqual(JSON.parse(run.stdout), {
      map: '.scratch/checkout/decision-map.md',
      frontier: [{ id: 'D-1', decision: 'Which provider', type: 'research' }],
      in_progress: [],
      elsewhere: [{ file: '.scratch/checkout/brief.md', line: 2, text: 'Guests?' }],
    })
  })
})

// What an effort left out goes to the evolutions log, and nothing read it back when the subject
// reopened. A new map starts from what the earlier efforts already set aside.
describe('evolutionsLeftOut', () => {
  let repo
  const put = (path, text) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true })
    writeFileSync(join(repo, path), text)
  }
  const entry = ({ id, finding, became = 'nothing yet' }) => `### ${id}: ${finding}\n- **Found by:** a retro\n- **Kind:** capability\n- **Became:** ${became}\n`

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'decision-map-evolutions-'))
  })

  afterEach(() => rmSync(repo, { recursive: true, force: true }))

  test('an entry that became nothing yet is listed, with where it is written', () => {
    put('docs/evolutions.md', `# Evolutions\n\n## Entries\n\n${entry({ id: 'EV-1', finding: 'Guests want to pay without an account' })}`)

    assert.deepEqual(evolutionsLeftOut({ root: repo }), [{ file: 'docs/evolutions.md', line: 5, id: 'EV-1', finding: 'Guests want to pay without an account', kind: 'capability' }])
  })

  test('an entry that became a requirement is not offered again', () => {
    put('docs/evolutions.md', `## Entries\n\n${entry({ id: 'EV-1', finding: 'Guest checkout', became: 'RF-012' })}\n${entry({ id: 'EV-2', finding: 'Refund by link' })}`)

    assert.deepEqual(evolutionsLeftOut({ root: repo }).map(({ id }) => id), ['EV-2'])
  })

  test('nothing yet is read the same when the log wrote it as code', () => {
    put('docs/evolutions.md', entry({ id: 'EV-4', finding: 'Pay by link', became: '`nothing yet`' }))

    assert.deepEqual(evolutionsLeftOut({ root: repo }).map(({ id }) => id), ['EV-4'])
  })

  // Real logs close the sentence, or add when it was last looked at.
  for (const became of ['nothing yet.', 'nothing yet; looked at again 2026-11', 'nothing yet \u2014 waits for the next effort']) {
    test(`"${became}" is still an entry nobody took up`, () => {
      put('docs/evolutions.md', entry({ id: 'EV-5', finding: 'Pay in two cards', became }))

      assert.deepEqual(evolutionsLeftOut({ root: repo }).map(({ id }) => id), ['EV-5'])
    })
  }

  test('an entry that names what it became after the words nothing yet was taken up', () => {
    put('docs/evolutions.md', entry({ id: 'EV-6', finding: 'Pay in two cards', became: 'RF-031 (was: nothing yet)' }))

    assert.deepEqual(evolutionsLeftOut({ root: repo }), [])
  })

  test('a title written after a dash is read like one written after a colon', () => {
    put('docs/evolutions.md', '### EV-7 \u2014 Pay with a voucher\n- **Became:** nothing yet\n### EV-8 - Pay by invoice\n- **Became:** nothing yet\n')

    assert.deepEqual(evolutionsLeftOut({ root: repo }).map(({ id, finding }) => `${id}: ${finding}`), ['EV-7: Pay with a voucher', 'EV-8: Pay by invoice'])
  })

  test('an entry with no Became line was never taken up', () => {
    put('docs/evolutions.md', '## Entries\n\n### EV-3: Split payments\n- **Kind:** opportunity\n')

    assert.deepEqual(evolutionsLeftOut({ root: repo }).map(({ id, kind }) => `${id} ${kind}`), ['EV-3 opportunity'])
  })

  test('every evolutions log under docs is read, the one of a feature folder included', () => {
    put('docs/evolutions.md', entry({ id: 'EV-1', finding: 'Guest checkout' }))
    put('docs/feed/evolutions.md', entry({ id: 'EV-1', finding: 'Mute a topic' }))
    put('docs/feed/notes.md', entry({ id: 'EV-9', finding: 'Not a log' }))

    assert.deepEqual(evolutionsLeftOut({ root: repo }).map(({ file, finding }) => `${file}: ${finding}`), ['docs/evolutions.md: Guest checkout', 'docs/feed/evolutions.md: Mute a topic'])
  })

  test('a project with no log has nothing to inherit', () => {
    assert.deepEqual(evolutionsLeftOut({ root: repo }), [])
  })

  test('the command line lists the log without an effort', () => {
    put('docs/evolutions.md', entry({ id: 'EV-1', finding: 'Guest checkout' }))

    const run = spawnSync('node', [script, 'evolutions', '--root', repo], { encoding: 'utf8' })

    assert.deepEqual(JSON.parse(run.stdout).map(({ id }) => id), ['EV-1'])
  })

  test('the command line lists the decisions of the map that a document does not cite', () => {
    put('.scratch/checkout/decision-map.md', '## Decided\n- **D-1** (2026-10-30): Stripe. Lives in: here\n- **D-2** (2026-11-02): No guests. Lives in: here\n')
    put('docs/product/prd.md', '- RF-001: pay by card. Origin: D-1\n')

    const run = spawnSync('node', [script, 'uncited', '--effort', 'checkout', '--in', 'docs/product/prd.md', '--root', repo], { encoding: 'utf8' })

    assert.deepEqual(JSON.parse(run.stdout), [{ id: 'D-2', decision: 'No guests' }])
  })

  test('the command line says which flag is missing', () => {
    const run = spawnSync('node', [script, 'uncited', '--effort', 'checkout', '--root', repo], { encoding: 'utf8' })

    assert.deepEqual({ status: run.status, usage: /uncited --effort <effort> --in <document>/.test(run.stderr) }, { status: 1, usage: true })
  })
})

// A closed map sends the owner to the PRD. Every decision it holds is then the origin of something
// the PRD says, and the ones the PRD names nowhere are found by reading, not by trust.
describe('decidedNotCited', () => {
  const mapText = ['## Decided', '- **D-1** (2026-10-30): Stripe is the provider. Lives in: docs/adr/0007.md', '- **D-2** (2026-11-02): Guests cannot pay (revised 2026-11-05; was: guests pay). Lives in: here', '- **D-10** (2026-11-09): Refunds go by link. Lives in: here', '', '## Open decisions'].join('\n')

  test('a decision the document names nowhere is listed with what was decided', () => {
    const sut = decidedNotCited({ mapText, documentText: 'RF-001 (origin: D-1), RF-002 (origin: D-10)' })

    assert.deepEqual(sut, [{ id: 'D-2', decision: 'Guests cannot pay (revised 2026-11-05; was: guests pay)' }])
  })

  test('a document that names D-10 has not named D-1', () => {
    const sut = decidedNotCited({ mapText, documentText: 'origin: D-10, D-2' })

    assert.deepEqual(sut.map(({ id }) => id), ['D-1'])
  })

  test('a document that names every decision leaves none', () => {
    assert.deepEqual(decidedNotCited({ mapText, documentText: 'D-1, D-2 and D-10' }), [])
  })
})

// The map is a file the stage writes and the script reads, and the stage and the flow call the script.
describe('the decision map file and the script that reads it', () => {
  const skill = read('skills/decision-map/SKILL.md')
  const template = read('templates/decision-map.md')
  // The flow calls the script in its report and lists the map's path among the documents.
  const flow = ['skills/flow/SKILL.md', 'skills/flow/documents.md'].map(read).join('\n')

  test('a Decided line has one shape, the same in the stage and in the template', () => {
    const decidedLine = '`- **D-<n>** (<YYYY-MM-DD>): <the decision>. Lives in: <path#anchor | here>`'

    assert.deepEqual([skill, template].map((text) => text.includes(decidedLine)), [true, true])
  })

  // scripts/decision-map.mjs takes `frontier`, `elsewhere` or `decided`, and `--effort`.
  test('the stage and the flow call the script with a subcommand and the flag it parses', () => {
    assert.deepEqual(
      {
        decided: skill.includes('decision-map.mjs" decided --effort <effort>'),
        frontier: [skill, flow].map((text) => text.includes('decision-map.mjs" frontier --effort <effort>')),
      },
      { decided: true, frontier: [true, true] },
    )
  })

  // The script reads the table under `Open decisions` by its column names.
  test('the template has the sections the map is made of, and the table the script reads', () => {
    for (const section of ['Destination', 'Decided', 'Open decisions', 'Open elsewhere', 'Fog', 'Out of scope', 'Next step']) assert.match(template, new RegExp(`## ${section}`))
    assert.match(template, /\| Id \| Decision \| Type \| Blocks \| Blocked by \| In progress \|/)
  })

  test('every subcommand a stage calls is one the script has, and every one the script has is called', () => {
    const callers = ['skills/decision-map/SKILL.md', 'skills/flow/SKILL.md', 'commands/tm-prd.md'].map(read).join('\n')
    const called = [...new Set([...callers.matchAll(/decision-map\.mjs" (\w+)/g)].map(([, subcommand]) => subcommand))].sort()

    assert.deepEqual(called, [...SUBCOMMANDS].sort())
  })

  // The writer of the PRD has no shell: the command that calls it runs the check on what it wrote.
  test('the PRD command checks the document the writer wrote, with the flags the script parses', () => {
    const [, checked] = read('commands/tm-prd.md').match(/decision-map\.mjs" uncited --effort <effort> --in ([^\s`]+)/) ?? []

    assert.ok(checked && read('agents/prd-writer.md').includes(`\`${checked}\``), `the writer does not write ${checked}`)
  })

  test('the map is written where the script and the flow look for it', () => {
    assert.deepEqual([skill, flow].map((text) => text.includes('`.scratch/<effort>/decision-map.md`')), [true, true])
  })
})
