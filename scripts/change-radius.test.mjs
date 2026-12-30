import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { changeRadius } from './change-radius.mjs'

// A change of decision used to reopen every stage in order: 37 stage commands and 29 validations for
// one of them. The radius is where the old decision is written, section by section, from the PRD to the
// open plans; the route is the stages that own those places, and no other.

describe('changeRadius', () => {
  let root
  const put = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  const radiusOf = (...terms) => changeRadius({ root, terms })
  const sectionsOf = (sut, path) => sut.documents.find((document) => document.path === path)?.sections.map(({ heading }) => heading)
  const openTicket = (feature, slug, text = 'The card groups joins.\n') => put(`.scratch/${feature}/issues/${slug}.md`, `# ${slug.slice(0, 2)}: ${slug.slice(3)}\n\n## Metadata (required)\n- **Status:** ready\n\n## What to build\n${text}`)

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'change-radius-'))
  })

  afterEach(() => rmSync(root, { recursive: true, force: true }))

  test('a project where nothing names the decision has an empty radius and no route', () => {
    put('docs/product/prd.md', '# PRD\n\n## Requirements\nRF-001: a member exports the ledger.\n')

    assert.deepEqual(radiusOf('grouped card'), { terms: ['grouped card'], documents: [], work: [], shipped: [], route: [], searched: 1 })
  })

  test('a document is in the radius by the sections that name the decision, and only those', () => {
    put('docs/product/prd.md', '# PRD\n\n## Summary\nA feed of joins.\n\n## Requirements\nRF-004: joins show as one grouped card.\n\n### Feed\nThe Grouped Card collapses.\n')

    assert.deepEqual(sectionsOf(radiusOf('grouped card'), 'docs/product/prd.md'), ['Requirements', 'Feed'])
  })

  test('each hit quotes the line, so the owner sees the words that become false', () => {
    put('docs/architecture/hld.md', '# HLD\n\n## Flows\nFirst.\nThe feed builds one grouped card per community.\n')

    assert.deepEqual(radiusOf('grouped card').documents[0].sections[0].hits, [{ line: 5, text: 'The feed builds one grouped card per community.' }])
  })

  test('any of the terms puts a section in the radius', () => {
    put('docs/product/prd.md', '# PRD\n\n## Goals\nRF-004 holds.\n\n## Scope\nJoins collapse.\n')

    assert.deepEqual(sectionsOf(radiusOf('grouped card', 'RF-004', 'collapse'), 'docs/product/prd.md'), ['Goals', 'Scope'])
  })

  test('a word is found in its inflections, and never in the middle of another word', () => {
    put('docs/product/prd.md', '# PRD\n\n## Goals\nTwo grouped cards.\n\n## Scope\nRegrouped cardinality.\n')

    assert.deepEqual(sectionsOf(radiusOf('grouped card'), 'docs/product/prd.md'), ['Goals'])
  })

  test('an id is matched whole: RF-004 is not found inside RF-0041', () => {
    put('docs/product/prd.md', '# PRD\n\n## Goals\nRF-0041 holds.\n')

    assert.deepEqual(radiusOf('RF-004').documents, [])
  })

  test('each living document names the stage that writes it', () => {
    for (const path of ['docs/product/prd.md', 'docs/architecture/hld.md', 'docs/architecture/components.md', 'docs/features/README.md', 'docs/architecture/boundaries.md']) put(path, '## Any\na grouped card\n')

    assert.deepEqual(radiusOf('grouped card').route, ['/tm-prd', '/tm-hld', '/tm-components', '/tm-decompose', '/tm-boundaries'])
  })

  test('the documents of a feature are amended by one run of its stage', () => {
    put('docs/features/feed/fdd.md', '## Rules\na grouped card\n')
    put('docs/features/feed/README.md', '## What it does\na grouped card\n')

    assert.deepEqual(radiusOf('grouped card').route, ['/tm-fdd feed'])
  })

  test('an accepted ADR that names the decision goes through the triage; one that no longer binds is left out', () => {
    put('docs/adr/0012-grouping.md', '---\nkind: adr\nstatus: accepted\n---\n\n# ADR-0012\n\n## Decision\nOne grouped card.\n')
    put('docs/adr/0003-old.md', '---\nkind: adr\nstatus: superseded\n---\n\n# ADR-0003\n\n## Decision\nOne grouped card.\n')

    const sut = radiusOf('grouped card')

    assert.deepEqual({ documents: sut.documents.map(({ path }) => path), route: sut.route }, { documents: ['docs/adr/0012-grouping.md'], route: ['/tm-adr-propose'] })
  })

  test('the glossary of each context is searched, and has no stage: the term is rewritten where it is', () => {
    put('CONTEXT.md', '## Contexts\n| Context | Glossary | Covers |\n|---|---|---|\n| Feed | `docs/feed/CONTEXT.md` | `feed` |\n')
    put('docs/feed/CONTEXT.md', '## Terms\n| Term | Definition |\n|---|---|\n| Grouped card | Joins shown as one |\n')

    const sut = radiusOf('grouped card')

    assert.deepEqual({ documents: sut.documents.map(({ path, command }) => ({ path, command })), route: sut.route }, { documents: [{ path: 'docs/feed/CONTEXT.md', command: null }], route: [] })
  })

  test('an open ticket that names the decision is reopened from the first artifact that does', () => {
    openTicket('feed', '01-joins')
    put('.scratch/feed/design/01-joins.md', '## Nodes\nThe grouped card node.\n')
    put('.scratch/feed/plans/01-joins/plan.md', '## SI-1\nRender the grouped card.\n')
    openTicket('feed', '02-likes', 'Likes only.\n')
    put('.scratch/feed/plans/02-likes/plan.md', '## SI-1\nReuse the grouped card.\n')

    const sut = radiusOf('grouped card')

    assert.deepEqual(
      { work: sut.work.map(({ ticket, artifacts }) => `${ticket}: ${artifacts.map(({ kind }) => kind).join(', ')}`), route: sut.route },
      { work: ['01-joins: design, plan', '02-likes: plan'], route: ['/tm-design 01-joins', '/tm-plan 01-joins', '/tm-plan 02-likes'] },
    )
  })

  test('a ticket whose own text names the decision sends its feature back to the ticket stage first', () => {
    openTicket('feed', '01-joins', 'Show the grouped card.\n')

    assert.deepEqual(radiusOf('grouped card').route, ['/tm-tickets feed'])
  })

  test('a finished ticket that names the decision is shipped work: listed apart, with no command', () => {
    openTicket('feed', '01-joins', 'Show the grouped card.\n')
    put('.scratch/feed/plans/01-joins/progress.md', '---\nkind: progress\nstatus: completed\n---\n')

    const sut = radiusOf('grouped card')

    assert.deepEqual({ shipped: sut.shipped, work: sut.work, route: sut.route }, { shipped: [{ feature: 'feed', ticket: '01-joins' }], work: [], route: [] })
  })

  test('the route follows the order the documents derive from each other, then the tickets', () => {
    openTicket('feed', '01-joins', 'Show the grouped card.\n')
    put('docs/features/feed/fdd.md', '## Rules\na grouped card\n')
    put('docs/architecture/hld.md', '## Flows\na grouped card\n')
    put('docs/product/prd.md', '## Requirements\na grouped card\n')
    put('docs/architecture/boundaries.md', '## Edges\na grouped card\n')

    assert.deepEqual(radiusOf('grouped card').route, ['/tm-prd', '/tm-hld', '/tm-fdd feed', '/tm-boundaries', '/tm-tickets feed'])
  })

  test('the line of a hit is its line in the file, frontmatter included', () => {
    put('docs/product/prd.md', '---\nkind: prd\nstatus: approved\n---\n\n# PRD\n\n## Requirements\na grouped card\n')

    assert.equal(radiusOf('grouped card').documents[0].sections[0].hits[0].line, 9)
  })

  test('a ticket marked done is shipped work too, with or without a progress file', () => {
    put('.scratch/feed/issues/01-joins.md', '# 01: joins\n\n## Metadata (required)\n- **Status:** done (PR #7)\n\n## What to build\nShow the grouped card.\n')

    assert.deepEqual(radiusOf('grouped card').shipped, [{ feature: 'feed', ticket: '01-joins' }])
  })

  test('it says how many documents it searched, so an empty radius is not mistaken for nothing read', () => {
    put('docs/product/prd.md', '## Requirements\nnothing\n')
    put('docs/architecture/hld.md', '## Flows\na grouped card\n')
    openTicket('feed', '01-joins', 'Likes.\n')

    assert.equal(radiusOf('grouped card').searched, 3)
  })

  test('with no term to look for it refuses, and says what it needs', () => {
    assert.throws(() => changeRadius({ root, terms: [] }), /at least one term/)
  })
})

// The change stage calls the script and reads its answer by name: the flag and the fields are written
// in the stage's text and in the script.
describe('the change stage and the script it calls', () => {
  const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')
  const stage = readFileSync(join(pluginRoot, 'skills', 'change', 'SKILL.md'), 'utf8')

  test('the stage passes its terms by the flag the script parses', () => {
    const script = readFileSync(join(pluginRoot, 'scripts', 'change-radius.mjs'), 'utf8')

    assert.deepEqual({ called: stage.includes('scripts/change-radius.mjs" --term "'), parsed: script.includes("valuesAfter('--term')") }, { called: true, parsed: true })
  })

  test('every field the stage reads from the answer is a field the script prints', () => {
    const root = mkdtempSync(join(tmpdir(), 'change-radius-'))
    const printed = Object.keys(changeRadius({ root, terms: ['any'] }))
    rmSync(root, { recursive: true, force: true })
    const read = ['route', 'shipped', 'searched'].filter((field) => stage.includes(`\`${field}\``))

    assert.deepEqual({ read, missing: read.filter((field) => !printed.includes(field)) }, { read: ['route', 'shipped', 'searched'], missing: [] })
  })
})

// The door amends the radius by calling the writer of each document's stage. The writer it names for a
// stage has to be the one that stage's command calls, and the stages it names are the ones the route prints.
describe('the amendment pass and the stages it stands in for', () => {
  const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')
  const read = (path) => readFileSync(join(pluginRoot, path), 'utf8')
  const WRITER_ROW = /^\| `\/(tm-[a-z-]+)[^|]*\| call the Agent tool with `([a-z-]+)`/gm
  const writers = [...read('skills/change/amend.md').matchAll(WRITER_ROW)].map(([, stage, writer]) => ({ stage, writer }))

  test('each writer the pass dispatches is the one its stage calls', () => {
    const others = writers.filter(({ stage, writer }) => !read(`commands/${stage}.md`).includes(`Call the Agent tool with \`${writer}\``))

    assert.deepEqual({ listed: writers.length > 0, others }, { listed: true, others: [] })
  })

  test('every document stage the route can print has its writer in the pass', () => {
    const root = mkdtempSync(join(tmpdir(), 'change-radius-'))
    const put = (path) => {
      mkdirSync(dirname(join(root, path)), { recursive: true })
      writeFileSync(join(root, path), '## Any\na grouped card\n')
    }
    for (const path of ['docs/product/prd.md', 'docs/architecture/hld.md', 'docs/architecture/components.md', 'docs/features/README.md', 'docs/features/feed/fdd.md', 'docs/architecture/boundaries.md']) put(path)
    const printed = changeRadius({ root, terms: ['grouped card'] }).route.map((command) => command.split(' ')[0].slice(1))
    rmSync(root, { recursive: true, force: true })

    assert.deepEqual(printed.filter((stage) => !writers.some((row) => row.stage === stage)), [])
  })

  test('the stage sends the owner who goes on to the pass', () => {
    assert.ok(read('skills/change/SKILL.md').includes('${CLAUDE_PLUGIN_ROOT}/skills/change/amend.md'))
  })
})
