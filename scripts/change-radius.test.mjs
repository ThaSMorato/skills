import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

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

  // A third reading: the search stopped on a file it could not open, never came back from a pipe, and
  // missed a term its reader would see at a glance.
  describe('what the second fix still left out', () => {
    const skippedBy = (sut) => sut.skipped.flatMap(({ paths, why }) => paths.map((path) => `${path}: ${why}`))
    const pathsNaming = (sut) => sut.documents.map(({ path }) => path)
    const fromTheCommandLine = () => spawnSync('node', [fileURLToPath(new URL('./change-radius.mjs', import.meta.url)), '--root', root, '--term', 'grouped card'], { encoding: 'utf8', timeout: 3000 })
    const notRoot = { skip: process.getuid?.() === 0 && 'root opens every file' }

    test('BUG: a term in a heading, in emphasis or broken over two lines is not found', { skip: 'pinned the bug the next tests flip' }, () => {
      put('docs/product/prd.md', '# PRD\n\n## The grouped card\nNothing else.\n\n## Feed\nThe _grouped card_ joins likes.\n\n## Layout\nA feed shows one grouped\ncard per post.\n')

      assert.deepEqual(pathsNaming(radiusOf('grouped card')), [])
    })

    test('BUG: a file that cannot be read stops the search', { skip: 'pinned the bug the next tests flip' }, () => {
      put('docs/product/prd.md', 'A grouped card.\n')
      put('docs/product/locked.md', 'A grouped card.\n')
      chmodSync(join(root, 'docs/product/locked.md'), 0o000)

      assert.throws(() => radiusOf('grouped card'), /EACCES/)
    })

    test('BUG: a folder named like a document of the effort stops the search', { skip: 'pinned the bug the next tests flip' }, () => {
      openTicket('feed', '01-joins')
      put('.scratch/feed/scope.md/draft.md', 'A grouped card.\n')

      assert.throws(() => radiusOf('grouped card'), /EISDIR/)
    })

    test('BUG: a folder named like a ticket stops the search', { skip: 'pinned the bug the next tests flip' }, () => {
      put('.scratch/feed/issues/04-later.md/notes.md', 'A grouped card.\n')

      assert.throws(() => radiusOf('grouped card'), /EISDIR/)
    })

    test('BUG: a ticket that is a link to nothing stops the search', { skip: 'pinned the bug the next tests flip' }, () => {
      openTicket('feed', '01-joins')
      symlinkSync(join(root, 'gone.md'), join(root, '.scratch/feed/issues/02-gone.md'))

      assert.throws(() => radiusOf('grouped card'), /ENOENT/)
    })

    test('BUG: a pipe among the documents holds the search for good', { skip: 'pinned the bug the next tests flip' }, () => {
      put('docs/product/prd.md', 'A grouped card.\n')
      execFileSync('mkfifo', [join(root, 'docs/product/feed.pipe')])

      assert.equal(fromTheCommandLine().error?.code, 'ETIMEDOUT')
    })

    test('BUG: a file directly in .scratch and an effort that is a link are left out in silence', { skip: 'pinned the bug the next tests flip' }, () => {
      put('docs/product/prd.md', 'Nothing of it.\n')
      put('.scratch/notes.md', 'A grouped card.\n')
      put('elsewhere/scope.md', 'A grouped card.\n')
      symlinkSync(join(root, 'elsewhere'), join(root, '.scratch/linked'))

      const sut = radiusOf('grouped card')

      assert.deepEqual([...pathsNaming(sut), ...skippedBy(sut)], [])
    })

    test('a term is found in a heading, inside an emphasis and across a line break', () => {
      put('docs/product/prd.md', '# PRD\n\n## The grouped card\nNothing else.\n\n## Feed\nThe _grouped card_ joins likes.\n\n## Layout\nA feed shows one grouped\ncard per post.\n')

      assert.deepEqual(radiusOf('grouped card').documents[0].sections, [
        { heading: 'The grouped card', hits: [{ line: 3, text: 'The grouped card' }] },
        { heading: 'Feed', hits: [{ line: 7, text: 'The _grouped card_ joins likes.' }] },
        { heading: 'Layout', hits: [{ line: 10, text: 'A feed shows one grouped' }] },
      ])
    })

    test('a term is still not found inside a longer word or a longer id', () => {
      put('docs/product/prd.md', '## Feed\nThe ungrouped card, the pre-grouped card and RF-0041.\n')

      assert.deepEqual(pathsNaming(radiusOf('grouped card', 'RF-004')), [])
    })

    test('the name this script gives a part with no heading is not text of the document', () => {
      put('docs/product/prd.md', 'An opening line.\n')
      put('docs/api/contract.yaml', 'paths: {}\n')

      assert.deepEqual(pathsNaming(radiusOf('top', 'whole file')), [])
    })

    test('a hit carries the line it stands on, wherever in the section', () => {
      put('docs/product/prd.md', '## Feed\nNo.\nA longer line that names nothing of it.\ngrouped card opens this line.\n\nAnd this one ends on the grouped card\nEnd.\n')

      assert.deepEqual(radiusOf('grouped card').documents[0].sections[0].hits, [
        { line: 4, text: 'grouped card opens this line.' },
        { line: 6, text: 'And this one ends on the grouped card' },
      ])
    })

    test('a hit at the very end of a line, far down its section, is on that line', () => {
      put('docs/product/prd.md', `## Feed\n${'a\n'.repeat(9)}This line ends on RF-004\nThe feature is F1\nEnd.\n`)

      assert.deepEqual(radiusOf('RF-004', 'F1').documents[0].sections[0].hits, [
        { line: 11, text: 'This line ends on RF-004' },
        { line: 12, text: 'The feature is F1' },
      ])
    })

    test('a line that names two of the terms is one hit', () => {
      put('docs/product/prd.md', '## Feed\nRF-004: the grouped card, and the grouped card again.\n')

      assert.deepEqual(radiusOf('grouped card', 'RF-004').documents[0].sections, [{ heading: 'Feed', hits: [{ line: 2, text: 'RF-004: the grouped card, and the grouped card again.' }] }])
    })

    test('a file this user may not open is named, and the search goes on', notRoot, () => {
      put('docs/product/prd.md', 'A grouped card.\n')
      put('docs/product/locked.md', 'A grouped card.\n')
      chmodSync(join(root, 'docs/product/locked.md'), 0o000)

      const sut = radiusOf('grouped card')

      assert.deepEqual({ naming: pathsNaming(sut), skipped: skippedBy(sut) }, { naming: ['docs/product/prd.md'], skipped: ['docs/product/locked.md: a file this user may not open'] })
    })

    test('a folder named like a document of the effort is a folder no stage writes', () => {
      openTicket('feed', '01-joins')
      put('.scratch/feed/scope.md/draft.md', 'A grouped card.\n')

      assert.deepEqual(skippedBy(radiusOf('grouped card')), ['.scratch/feed/scope.md/: a folder no stage of the flow writes, which is not opened'])
    })

    test('a folder named like a ticket is no ticket, and what it holds is searched', () => {
      put('.scratch/feed/issues/04-later.md/notes.md', 'A grouped card.\n')

      const sut = radiusOf('grouped card')

      assert.deepEqual({ naming: pathsNaming(sut), work: sut.work }, { naming: ['.scratch/feed/issues/04-later.md/notes.md'], work: [] })
    })

    test('a folder named like the node map of a ticket is not read as the node map', () => {
      openTicket('feed', '01-joins')
      put('.scratch/feed/design/01-joins.md/notes.md', 'A grouped card.\n')

      const sut = radiusOf('grouped card')

      assert.deepEqual({ naming: pathsNaming(sut), work: sut.work }, { naming: ['.scratch/feed/design/01-joins.md/notes.md'], work: [] })
    })

    test('a ticket that is a link is no ticket, and is named as a link', () => {
      openTicket('feed', '01-joins')
      symlinkSync(join(root, 'gone.md'), join(root, '.scratch/feed/issues/02-gone.md'))

      assert.deepEqual(skippedBy(radiusOf('grouped card')), ['.scratch/feed/issues/02-gone.md: a link, which is not followed'])
    })

    test('a pipe among the documents is named, and the search comes back', () => {
      put('docs/product/prd.md', 'A grouped card.\n')
      execFileSync('mkfifo', [join(root, 'docs/product/feed.pipe')])

      const sut = fromTheCommandLine()

      assert.deepEqual({ status: sut.status, skipped: skippedBy(JSON.parse(sut.stdout || '{"skipped":[]}')) }, { status: 0, skipped: ['docs/product/feed.pipe: not a file to read (a pipe, a socket or a device)'] })
    })

    test('a file left directly in .scratch is searched, and an effort that is a link is named', () => {
      put('docs/product/prd.md', 'Nothing of it.\n')
      put('.scratch/notes.md', 'A grouped card.\n')
      put('elsewhere/scope.md', 'A grouped card.\n')
      symlinkSync(join(root, 'elsewhere'), join(root, '.scratch/linked'))

      const sut = radiusOf('grouped card')

      assert.deepEqual({ naming: sut.documents.map(({ path, command }) => `${path} ${command}`), skipped: skippedBy(sut) }, { naming: ['.scratch/notes.md null'], skipped: ['.scratch/linked: a link, which is not followed'] })
    })
  })

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'change-radius-'))
  })

  afterEach(() => rmSync(root, { recursive: true, force: true }))

  test('a project where nothing names the decision has an empty radius and no route', () => {
    put('docs/product/prd.md', '# PRD\n\n## Requirements\nRF-001: a member exports the ledger.\n')

    assert.deepEqual(radiusOf('grouped card'), { terms: ['grouped card'], documents: [], work: [], shipped: [], route: [], searched: 1, skipped: [] })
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

  // The radius is what the owner reads as the cost of a change. It was searched in a fixed list of
  // paths, and a file outside the list was left out without a word.
  describe('what used to be left out', () => {
    const SKIP = { skip: 'pinned the bug the next tests flip' }

    test('BUG: a part of the PRD kept in its own file is not searched', SKIP, () => {
      put('docs/product/prd/requirements.md', '## Requirements\na grouped card\n')

      assert.deepEqual(radiusOf('grouped card').documents, [])
    })

    test('BUG: an ADR that names a requirement only in its frontmatter is not in the radius', SKIP, () => {
      put('docs/adr/0012-grouping.md', '---\nkind: adr\nstatus: accepted\nrequirements: [RF-004]\n---\n\n## Decision\nOne card.\n')

      assert.deepEqual(radiusOf('RF-004').documents, [])
    })

    test('BUG: a subfolder of a feature is not searched', SKIP, () => {
      put('docs/features/feed/fdd.md', '## Rules\nnothing\n')
      put('docs/features/feed/flows/join.md', '## Steps\na grouped card\n')

      assert.deepEqual(radiusOf('grouped card').documents, [])
    })

    test('BUG: an accepted ADR is left out when its status has a capital letter', SKIP, () => {
      put('docs/adr/0012-grouping.md', '---\nkind: adr\nstatus: Accepted\n---\n\n## Decision\nOne grouped card.\n')

      assert.deepEqual(radiusOf('grouped card').documents, [])
    })

    test('BUG: the scope and the criteria of an effort are not searched', SKIP, () => {
      put('.scratch/feed/scope.md', '## Requirements\na grouped card\n')
      put('.scratch/feed/criteria/feed.md', '## Criteria\na grouped card\n')

      assert.deepEqual(radiusOf('grouped card').documents, [])
    })

    test('BUG: a root with no documents answers as if it had searched', SKIP, () => {
      assert.equal(radiusOf('grouped card').searched, 0)
    })
  })

  const ownersOf = (sut) => sut.documents.map(({ path, command }) => `${path} by ${command}`)

  test('a part of a living document kept in a folder of its name belongs to the same stage', () => {
    put('docs/product/prd/requirements.md', '## Requirements\na grouped card\n')
    put('docs/architecture/components/feed.md', '## Feed\na grouped card\n')

    assert.deepEqual(ownersOf(radiusOf('grouped card')), ['docs/product/prd/requirements.md by /tm-prd', 'docs/architecture/components/feed.md by /tm-components'])
  })

  test('any other file of the product or the architecture folder belongs to the document that opens the folder', () => {
    put('docs/product/personas.md', '## Members\na grouped card\n')
    put('docs/architecture/data/model.md', '## Tables\na grouped card\n')

    assert.deepEqual(ownersOf(radiusOf('grouped card')), ['docs/product/personas.md by /tm-prd', 'docs/architecture/data/model.md by /tm-hld'])
  })

  test('every file under a feature, however deep, is amended by one run of its stage', () => {
    put('docs/features/feed/fdd.md', '## Rules\nnothing\n')
    put('docs/features/feed/flows/join.md', '## Steps\na grouped card\n')
    put('docs/features/feed/contracts/v2/feed.md', '## Fields\na grouped card\n')

    assert.deepEqual(radiusOf('grouped card').route, ['/tm-fdd feed'])
  })

  test('a contract that is not markdown is searched as one part, with the line of each hit', () => {
    put('docs/features/feed/contracts/feed.yaml', '# the feed\ncards:\n  kind: grouped card\n')

    assert.deepEqual(radiusOf('grouped card').documents, [
      { path: 'docs/features/feed/contracts/feed.yaml', command: '/tm-fdd feed', sections: [{ heading: '(whole file)', hits: [{ line: 3, text: 'kind: grouped card' }] }] },
    ])
  })

  test('a document under docs that no stage writes is searched, with no stage', () => {
    put('docs/runbooks/deploy.md', '## Steps\na grouped card\n')

    assert.deepEqual(ownersOf(radiusOf('grouped card')), ['docs/runbooks/deploy.md by null'])
  })

  test('an accepted ADR binds however its status is capitalized', () => {
    put('docs/adr/0012-grouping.md', '---\nkind: adr\nstatus: Accepted\n---\n\n## Decision\nOne grouped card.\n')

    assert.deepEqual(radiusOf('grouped card').route, ['/tm-adr-propose'])
  })

  test('an ADR that names a requirement only in its frontmatter is in the radius, at the line that names it', () => {
    put('docs/adr/0012-grouping.md', '---\nkind: adr\nstatus: accepted\nrequirements: [RF-004]\n---\n\n## Decision\nOne card.\n')

    assert.deepEqual(radiusOf('RF-004').documents[0].sections, [{ heading: '(frontmatter)', hits: [{ line: 4, text: 'requirements: [RF-004]' }] }])
  })

  test('the scope, the cut and the criteria of an open effort are searched, under the stages that write them', () => {
    put('.scratch/feed/scope.md', '## Requirements\na grouped card\n')
    put('.scratch/feed/decomposition.md', '## Features\na grouped card\n')
    put('.scratch/feed/criteria/joins.md', '## Criteria\na grouped card\n')

    assert.deepEqual(ownersOf(radiusOf('grouped card')), ['.scratch/feed/scope.md by /tm-prd', '.scratch/feed/decomposition.md by /tm-decompose', '.scratch/feed/criteria/joins.md by /tm-fdd joins'])
  })

  test('an effort document takes its place in the route beside the living document of the same stage', () => {
    put('.scratch/feed/criteria/joins.md', '## Criteria\na grouped card\n')
    put('.scratch/feed/scope.md', '## Requirements\na grouped card\n')
    put('docs/architecture/boundaries.md', '## Edges\na grouped card\n')
    put('docs/architecture/hld.md', '## Flows\na grouped card\n')

    assert.deepEqual(radiusOf('grouped card').route, ['/tm-prd', '/tm-hld', '/tm-fdd joins', '/tm-boundaries'])
  })

  describe('what is not searched is said', () => {
    const skippedBy = (sut) => sut.skipped.flatMap(({ paths, why }) => paths.map((path) => `${path}: ${why}`))
    const NOT_TEXT = '\u0000PNG'

    test('an ADR that no longer binds, with its status', () => {
      put('docs/product/prd.md', '## Requirements\nnothing\n')
      put('docs/adr/0003-old.md', '---\nkind: adr\nstatus: superseded\n---\n\n## Decision\nOne grouped card.\n')

      assert.deepEqual(skippedBy(radiusOf('grouped card')), ['docs/adr/0003-old.md: an ADR with status superseded binds nothing'])
    })

    test('a file that is not text', () => {
      put('docs/product/prd.md', '## Requirements\nnothing\n')
      put('docs/architecture/context.png', NOT_TEXT)

      assert.deepEqual(skippedBy(radiusOf('grouped card')), ['docs/architecture/context.png: not a text file'])
    })

    for (const record of ['docs/validation/prd-hld.md', 'docs/retro/feed.md', 'docs/meta-retro/2026.md', 'docs/research/grouping.md', 'docs/analysis/feed.md', 'docs/flow-reports/feed.md']) {
      test(`the record of a run, which nobody rewrites: ${record}`, () => {
        put('docs/product/prd.md', '## Requirements\nnothing\n')
        put(record, '## Findings\na grouped card\n')

        assert.deepEqual(skippedBy(radiusOf('grouped card')), [`${record}: a record of a run, which says what held when it ran`])
      })
    }

    test('files skipped for one reason come as one group, with how many they are and the first ten', () => {
      for (let shot = 10; shot < 22; shot++) put(`docs/features/feed/shots/${shot}.png`, NOT_TEXT)
      put('docs/product/prd.md', '## Requirements\nnothing\n')

      const [group] = radiusOf('grouped card').skipped

      assert.deepEqual({ why: group.why, count: group.count, listed: group.paths.length, first: group.paths[0] }, { why: 'not a text file', count: 12, listed: 10, first: 'docs/features/feed/shots/10.png' })
    })

    test('a text file is told by what it holds, whatever its name ends with', () => {
      put('docs/features/feed/mock.html', '<h1>a grouped card</h1>\n')

      assert.deepEqual(radiusOf('grouped card').documents.map(({ path }) => path), ['docs/features/feed/mock.html'])
    })

    test('the documents of an effort whose every ticket shipped', () => {
      put('.scratch/feed/scope.md', '## Requirements\na grouped card\n')
      put('.scratch/feed/issues/01-joins.md', '# 01: joins\n\n## Metadata (required)\n- **Status:** done\n\n## What to build\nLikes.\n')

      assert.deepEqual(skippedBy(radiusOf('grouped card')), ['.scratch/feed/: its effort has shipped every ticket'])
    })

    test('what is skipped is not counted as searched', () => {
      put('docs/product/prd.md', '## Requirements\nnothing\n')
      put('docs/architecture/context.png', NOT_TEXT)

      assert.equal(radiusOf('grouped card').searched, 1)
    })
  })

  // The review of the fix above: the folder of an effort was still read by a list of names, a link under
  // docs/ stopped the script, and an ADR written on another machine was read as one with no status.
  describe('what the first fix still left out', () => {
    const SKIP = { skip: 'pinned the bug the next tests flip' }
    const pathsOf = (sut) => sut.documents.map(({ path, command }) => `${path} by ${command}`)
    const skippedBy = (sut) => sut.skipped.flatMap(({ paths, why }) => paths.map((path) => `${path}: ${why}`))
    const anEffort = () => {
      openTicket('feed', '01-joins', 'Likes.\n')
      put('.scratch/feed/brief.md', '## Heard\na grouped card\n')
      put('.scratch/feed/prototype/notes.md', 'a grouped card\n')
      put('.scratch/feed/plans/01-joins/si-02.md', 'a grouped card\n')
      put('.scratch/feed/design/01-joins/nodes.md', 'a grouped card\n')
      put('.scratch/feed/reviews/01-joins.md', 'a grouped card\n')
      put('.scratch/feed/plans/01-joins/validation.md', 'a grouped card\n')
    }

    test('BUG: a file of an effort that no list names is neither searched nor said to be skipped', SKIP, () => {
      anEffort()
      const sut = radiusOf('grouped card')

      assert.deepEqual({ documents: sut.documents, skipped: sut.skipped }, { documents: [], skipped: [] })
    })

    test('BUG: an ADR whose status key is capitalized binds nothing', SKIP, () => {
      put('docs/adr/0012-grouping.md', '---\nkind: adr\nStatus: accepted\n---\n\n## Decision\nOne grouped card.\n')

      assert.deepEqual(radiusOf('grouped card').documents, [])
    })

    test('BUG: an ADR with Windows line endings binds nothing', SKIP, () => {
      put('docs/adr/0012-grouping.md', '---\r\nkind: adr\r\nstatus: accepted\r\n---\r\n\r\n## Decision\r\nOne grouped card.\r\n')

      assert.deepEqual(radiusOf('grouped card').documents, [])
    })

    test('BUG: a link to a folder under docs/ stops the script', SKIP, () => {
      put('docs/product/prd.md', '## Requirements\na grouped card\n')
      put('shared/notes.md', 'a grouped card\n')
      symlinkSync(join(root, 'shared'), join(root, 'docs/shared'))

      assert.throws(() => radiusOf('grouped card'), /EISDIR/)
    })

    test('BUG: a root that holds only records of a run is searched in nothing, and says nothing', SKIP, () => {
      put('docs/validation/prd.md', 'a grouped card\n')

      assert.equal(radiusOf('grouped card').searched, 0)
    })

    test('every other file of an open effort is searched, under the stage of the ticket whose folder holds it', () => {
      anEffort()

      assert.deepEqual(pathsOf(radiusOf('grouped card')), [
        '.scratch/feed/brief.md by null',
        '.scratch/feed/design/01-joins/nodes.md by /tm-design 01-joins',
        '.scratch/feed/plans/01-joins/si-02.md by /tm-plan 01-joins',
        '.scratch/feed/prototype/notes.md by null',
      ])
    })

    test('what a run recorded in an effort is skipped, and said', () => {
      anEffort()

      assert.deepEqual(skippedBy(radiusOf('grouped card')), [
        '.scratch/feed/plans/01-joins/validation.md: a record of a run, which says what held when it ran',
        '.scratch/feed/reviews/: a record of a run, which says what held when it ran',
      ])
    })

    test('a file in the folder of a ticket that shipped is skipped with its ticket', () => {
      openTicket('feed', '01-joins', 'Likes.\n')
      put('.scratch/feed/issues/02-export.md', '# 02: export\n\n## Metadata (required)\n- **Status:** done\n\n## What to build\nExport.\n')
      put('.scratch/feed/plans/02-export/si-01.md', 'a grouped card\n')

      assert.deepEqual(skippedBy(radiusOf('grouped card')), ['.scratch/feed/plans/02-export/: its ticket has shipped'])
    })

    test('a folder of an effort that no stage writes is named, and never opened', () => {
      openTicket('feed', '01-joins', 'Likes.\n')
      put('.scratch/feed/worktrees/app/src/card.md', 'a grouped card\n')
      put('.scratch/feed/plans/01-joins/build/out.md', 'a grouped card\n')
      put('.scratch/feed/prototype/node_modules/pkg/readme.md', 'a grouped card\n')

      assert.deepEqual(skippedBy(radiusOf('grouped card')), [
        '.scratch/feed/plans/01-joins/build/: a folder no stage of the flow writes, which is not opened',
        '.scratch/feed/prototype/node_modules/: a folder no stage of the flow writes, which is not opened',
        '.scratch/feed/worktrees/: a folder no stage of the flow writes, which is not opened',
      ])
    })

    test('an accepted ADR binds whatever the case of its status key', () => {
      put('docs/adr/0012-grouping.md', '---\nkind: adr\nStatus: accepted\n---\n\n## Decision\nOne grouped card.\n')

      assert.deepEqual(radiusOf('grouped card').route, ['/tm-adr-propose'])
    })

    test('an accepted ADR binds whatever its line endings', () => {
      put('docs/adr/0012-grouping.md', '---\r\nkind: adr\r\nstatus: accepted\r\n---\r\n\r\n## Decision\r\nOne grouped card.\r\n')

      assert.deepEqual(radiusOf('grouped card').route, ['/tm-adr-propose'])
    })

    test('a link under docs/ is not followed, and said', () => {
      put('docs/product/prd.md', '## Requirements\na grouped card\n')
      put('shared/notes.md', 'a grouped card\n')
      symlinkSync(join(root, 'shared'), join(root, 'docs/shared'))

      assert.deepEqual(skippedBy(radiusOf('grouped card')), ['docs/shared: a link, which is not followed'])
    })

    test('a root where every candidate was skipped is refused, with how many', () => {
      put('docs/validation/prd.md', 'a grouped card\n')

      assert.throws(() => radiusOf('grouped card'), /nothing to search under .*: 1 file was left out \(a record of a run/)
    })
  })

  test('a root with nothing to search is refused, by its path', () => {
    assert.throws(() => radiusOf('grouped card'), new RegExp(`nothing to search under ${root.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))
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
    mkdirSync(join(root, 'docs'))
    writeFileSync(join(root, 'docs', 'notes.md'), 'nothing\n')
    const printed = Object.keys(changeRadius({ root, terms: ['any'] }))
    rmSync(root, { recursive: true, force: true })
    const read = ['route', 'shipped', 'searched', 'skipped'].filter((field) => stage.includes(`\`${field}\``))

    assert.deepEqual({ read, missing: read.filter((field) => !printed.includes(field)) }, { read: ['route', 'shipped', 'searched', 'skipped'], missing: [] })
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
})
