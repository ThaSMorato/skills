import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// An ADR is a commitment that is expensive to walk back. Two projects were sent to the ADR sweep on
// every amendment (60 hand-offs in three days, six sweeps in thirteen hours, two of them empty):
// each stage command named the sweep for any changed decision, and the bar was worded in four
// places, the one that gates without the cost of reversing. The bar has one home, the hand-off has
// one home, and an ADR command is named only for a decision whose record asks for it.

// Pins assert a bug as it was before its fix. They fail now, so they are skipped, and stay until the owner has read them.
const PINNED = true

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const readIfPresent = (path) => (existsSync(join(root, path)) ? read(path) : '')

const BAR = 'skills/domain-model/adr-bar.md'
const CHANGED_DECISIONS = 'skills/doc-validate/changed-decisions.md'
const LIVING_RULES = 'skills/doc-validate/living.md'
const VALIDATOR = 'skills/doc-validate/SKILL.md'
const ANALYZER = 'agents/adr-analyzer.md'
const AMENDING_COMMANDS = ['tm-prd', 'tm-hld', 'tm-fdd', 'tm-components', 'tm-boundaries'].map((name) => `commands/${name}.md`)
const REPORTING_WRITERS = ['prd-writer', 'hld-writer', 'fdd-writer', 'component-mapper', 'boundary-architect'].map((name) => `agents/${name}.md`)

const BAR_WORDED_AGAIN = /\*\*evident\*\*|hard to reverse|surprising without context|a real trade-off|lasts months|\b3[ -]E(?:'?s)?\b/i
const paragraphOf = (text, opening) => text.split('\n').find((line) => line.startsWith(opening)) ?? ''
const sectionOf = (text, heading) => text.split(/^(?=## )/m).find((section) => section.startsWith(heading)) ?? ''

function markdownFiles(dir) {
  return readdirSync(join(root, dir), { recursive: true })
    .filter((path) => path.endsWith('.md'))
    .map((path) => join(dir, path))
}

describe('the ADR bar', () => {
  test('has one home, with the three E\'s and the cost of reversing', () => {
    const sut = readIfPresent(BAR)

    assert.deepEqual(
      ['**Structural**', '**Evident**', '**Stable**', '**Costly to reverse**'].filter((name) => !sut.includes(name)),
      [],
    )
  })

  test('is worded nowhere else', () => {
    const sources = ['skills', 'agents', 'commands', 'templates', 'docs'].flatMap(markdownFiles).concat('README.md')

    assert.deepEqual(sources.filter((path) => path !== BAR && BAR_WORDED_AGAIN.test(read(path))), [])
  })

  test('is what every stage that offers or flags an ADR points at', () => {
    const appliers = [ANALYZER, 'agents/hld-writer.md', 'skills/domain-model/SKILL.md', 'templates/declined.md', CHANGED_DECISIONS]

    assert.deepEqual(appliers.filter((path) => !readIfPresent(path).includes('adr-bar.md')), [])
  })

  test('is cleared by a base technology when it is chosen or replaced, not when it is used', () => {
    const sut = readIfPresent(BAR)

    assert.match(sut, /Choosing or replacing/)
    assert.match(sut, /area that already uses one/)
  })

  test('leaves a change of mind that is cheap to undo where it is written', () => {
    const sut = readIfPresent(BAR)

    assert.match(sut, /cheap to undo/)
    assert.match(sut, /A document catching up/)
  })

  test('amends a recorded decision only when the change contradicts it', () => {
    assert.match(readIfPresent(BAR), /^## A change to a recorded decision$/m)
  })

  // A writer judges from the bar's file alone, so an order written only in the analyzer let the two
  // disagree on a decision that matches two sections: "SQLite for the proof of concept".
  test('says the order its sections apply in, and keeps a temporary base technology below', () => {
    const order = sectionOf(readIfPresent(BAR), '## The order')

    assert.match(order, /temporary choice[^\n]*base technology included/)
    assert.deepEqual((order.match(/^\d\. /gm) ?? []).length, 5)
  })

  test('is applied by the analyzer in the order the file gives, never one of its own', () => {
    const sut = read(ANALYZER)

    assert.match(sut, /in the order it gives/)
    assert.doesNotMatch(sut, /a base technology chosen or replaced clears it/)
  })

  test('is cited the same way by every stage that says why a candidate cleared it', () => {
    const cleared = 'what cleared the bar (the base-technology category, or how it meets each test)'

    assert.deepEqual([ANALYZER, 'agents/hld-writer.md'].filter((path) => !read(path).includes(cleared)), [])
  })
})

describe('a decision an amendment changed', () => {
  test('is reported by the writer with its record', () => {
    const sut = readIfPresent(CHANGED_DECISIONS)

    assert.deepEqual(['`recorded:', '`contradicts:', '`below the bar:', '`clears the bar:'].filter((record) => !sut.includes(record)), [])
  })

  test('has its rule in one file that the writers and the living-document rules point at', () => {
    const pointing = [LIVING_RULES, ...REPORTING_WRITERS]

    assert.deepEqual(pointing.filter((path) => !read(path).includes(CHANGED_DECISIONS)), [])
  })

  test('reaches an ADR command only when it contradicts an ADR or clears the bar, and then as one decision', () => {
    const sut = readIfPresent(CHANGED_DECISIONS)

    assert.match(sut, /`\/tm-adr-propose "<[^>]+>"`/)
    assert.doesNotMatch(sut, /\/tm-adr-identify/)
  })

  test('is handed off by every stage command through that file, with no ADR command of its own', () => {
    const handOffs = AMENDING_COMMANDS.map((path) => paragraphOf(read(path), '**Decisions the amendment changed**'))

    assert.deepEqual(
      handOffs.map((handOff) => ({ points: handOff.includes(CHANGED_DECISIONS), namesAnAdrCommand: /\/tm-adr-/.test(handOff) })),
      AMENDING_COMMANDS.map(() => ({ points: true, namesAnAdrCommand: false })),
    )
  })

  test('is a regression only when it contradicts an accepted ADR that nothing amends', () => {
    const rules = [read(LIVING_RULES), paragraphOf(read(VALIDATOR), '| `RG-N` |')]

    assert.deepEqual(
      rules.map((rule) => ({ contradiction: /contradicts an accepted ADR/.test(rule), missingAdr: /changed decision with no ADR/.test(rule) })),
      rules.map(() => ({ contradiction: true, missingAdr: false })),
    )
  })

  // The rule needs the accepted ADRs open. A validator that never opens `docs/adr/` never fires it, and
  // a contradicted ADR passes as clean.
  test('is checked against the accepted ADRs the validator is told how to find', () => {
    const sut = sectionOf(read(LIVING_RULES), '## For the validator')

    assert.deepEqual(['docs/adr/index.md', '`status: accepted`', '`scope`', '`features`'].filter((step) => !sut.includes(step)), [])
  })

  test('is never called a regression by a command', () => {
    assert.deepEqual(markdownFiles('commands').filter((path) => /is a regression/.test(read(path))), [])
  })
})

describe('one decision goes through the triage, never the sweep', () => {
  test('a decision that implementation surfaces is proposed, one at a time', () => {
    assert.match(paragraphOf(read('commands/tm-flow.md'), '    - **Back-edge:**'), /`\/tm-adr-propose "<[^>]+>"`/)
  })

  test('the analyzer takes a changed section as a candidate only through the bar', () => {
    assert.doesNotMatch(read(ANALYZER), /or the section it changed/)
  })
})

describe('the bugs as they were, kept for the owner to read beside the fix: delete when read', () => {
  test('pin: every stage command sends any changed decision to the ADR sweep', { skip: PINNED }, () => {
    const sweeping = AMENDING_COMMANDS.filter((path) => /show every one, then name `\/tm-adr-identify`, which records each as an ADR/.test(read(path)))

    assert.deepEqual(sweeping, AMENDING_COMMANDS)
  })

  test('pin: the bar is worded in four places, and the one that gates never weighs the cost of reversing', { skip: PINNED }, () => {
    assert.deepEqual(
      {
        domainModel: /\*\*structural\*\* \(hard to reverse\)/.test(read('skills/domain-model/SKILL.md')),
        declined: /surprising without context, a real trade-off/.test(read('templates/declined.md')),
        hldWriter: /a real trade-off \(structural, surprising without context, stable\)/.test(read('agents/hld-writer.md')),
        analyzer: /\*\*structural\*\*, \*\*evident\*\*/.test(read(ANALYZER)),
        analyzerGateWeighsReversal: /revers/i.test(paragraphOf(read(ANALYZER), '**Step 2:')),
      },
      { domainModel: true, declined: true, hldWriter: true, analyzer: true, analyzerGateWeighsReversal: false },
    )
  })

  test('pin: the commands call a missing ADR a regression, while the rule lets a reported change pass', { skip: PINNED }, () => {
    const threatening = AMENDING_COMMANDS.filter((path) => /A changed decision with no ADR is a regression `\/tm-doc-validate` reports/.test(read(path)))

    assert.deepEqual(
      { threatening, ruleClearsAReportedChange: /no line in the writer's return that reported it/.test(read(LIVING_RULES)) },
      { threatening: AMENDING_COMMANDS, ruleClearsAReportedChange: true },
    )
  })

  test('pin (review of #87): the order the bar applies in is written only in the analyzer', { skip: PINNED }, () => {
    assert.deepEqual(
      { inTheBar: /^## The order/m.test(read(BAR)), inTheAnalyzer: /in this order: a change that contradicts an accepted ADR is kept/.test(read(ANALYZER)) },
      { inTheBar: false, inTheAnalyzer: true },
    )
  })

  test('pin (review of #87): the validator is never told to open an ADR', { skip: PINNED }, () => {
    assert.doesNotMatch(sectionOf(read(LIVING_RULES), '## For the validator'), /docs\/adr/)
  })

  test('pin: the analyzer takes every changed section as a candidate, with or without an ADR behind it', { skip: PINNED }, () => {
    assert.match(read(ANALYZER), /every changed decision \(a contract, a boundary, a technology, an error behavior; not an addition\) is a candidate that `amends` or `supersedes` the ADR or the section it changed/)
  })
})
