import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { glossariesFor } from './glossary.mjs'

// A product with two conversations has two glossaries: one context cannot impose its word on the other.
// The root `CONTEXT.md` stays the door every stage opens. With one context it is the glossary; with
// several it is the index, and "which glossary applies here" is answered from its table.

const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')

describe('glossariesFor', () => {
  let root
  const put = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  const glossary = (path) => put(path, '# Glossary\n\n## Terms\n| Term | Definition |\n|---|---|\n| Lead | A person who asked to be contacted |\n')
  const index = (rows, { sharedTerms = false } = {}) =>
    put('CONTEXT.md', `# Glossaries: shop\n\n## Contexts\n| Context | Glossary | Covers |\n|---|---|---|\n${rows.join('\n')}\n${sharedTerms ? '\n## Terms\n| Term | Definition |\n|---|---|\n| Member | A person with an account |\n' : ''}`)
  const LEADS = '| Lead Bundles | `docs/leads/CONTEXT.md` | `lead-bundle-card`, `src/leads/` |'
  const FEED = '| Feed | `docs/feed/CONTEXT.md` | `feed-joins`, `lead-bundle-card` |'
  const twoContexts = (options) => {
    index([LEADS, FEED], options)
    glossary('docs/leads/CONTEXT.md')
    glossary('docs/feed/CONTEXT.md')
  }

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'glossary-'))
  })

  afterEach(() => rmSync(root, { recursive: true, force: true }))

  test('a project with no glossary has none to read', () => {
    assert.deepEqual(glossariesFor({ root, subject: 'feed-joins' }), { glossaries: [], contexts: [], matched: false, missing: [] })
  })

  test('a project with one glossary reads it for any work: nothing changes there', () => {
    glossary('CONTEXT.md')

    assert.deepEqual(glossariesFor({ root, subject: 'feed-joins' }), { glossaries: ['CONTEXT.md'], contexts: [], matched: true, missing: [] })
  })

  test('work on a feature reads the glossary of the context that covers it, and not the others', () => {
    twoContexts()

    assert.deepEqual(glossariesFor({ root, subject: 'feed-joins' }), { glossaries: ['docs/feed/CONTEXT.md'], contexts: ['Feed'], matched: true, missing: [] })
  })

  test('work on a file reads the glossary of the context that covers its folder', () => {
    twoContexts()

    assert.deepEqual(glossariesFor({ root, subject: 'src/leads/pricing/tiers.ts' }).glossaries, ['docs/leads/CONTEXT.md'])
  })

  test('a folder is covered whole, and a name that only starts like it is not', () => {
    twoContexts()

    assert.equal(glossariesFor({ root, subject: 'src/leads-archive/tiers.ts' }).matched, false)
  })

  test('a feature two contexts cover reads both glossaries', () => {
    twoContexts()

    assert.deepEqual(glossariesFor({ root, subject: 'lead-bundle-card' }).contexts, ['Lead Bundles', 'Feed'])
  })

  test('work no context covers reads every glossary, and says nothing matched', () => {
    twoContexts()

    assert.deepEqual(glossariesFor({ root, subject: 'billing' }), { glossaries: ['docs/leads/CONTEXT.md', 'docs/feed/CONTEXT.md'], contexts: ['Lead Bundles', 'Feed'], matched: false, missing: [] })
  })

  test('asked about nothing in particular, it lists every glossary', () => {
    twoContexts()

    assert.deepEqual(glossariesFor({ root }).glossaries, ['docs/leads/CONTEXT.md', 'docs/feed/CONTEXT.md'])
  })

  test('terms the index keeps for every context are read before the context glossary', () => {
    twoContexts({ sharedTerms: true })

    assert.deepEqual(glossariesFor({ root, subject: 'feed-joins' }).glossaries, ['CONTEXT.md', 'docs/feed/CONTEXT.md'])
  })

  test('a glossary the index names and the disk does not hold is reported missing', () => {
    index([LEADS, FEED])
    glossary('docs/feed/CONTEXT.md')

    assert.deepEqual(glossariesFor({ root }).missing, ['docs/leads/CONTEXT.md'])
  })

  test('a glossary that lives in another repository is named and never looked for on this disk', () => {
    index([FEED, '| Payments | `https://example.com/payments/CONTEXT.md` | `refund` |', '| Ledger | `../ledger/CONTEXT.md` | `export` |'])
    glossary('docs/feed/CONTEXT.md')

    assert.deepEqual(
      { refund: glossariesFor({ root, subject: 'refund' }).glossaries, missing: glossariesFor({ root }).missing },
      { refund: ['https://example.com/payments/CONTEXT.md'], missing: [] },
    )
  })

  test('the columns are read by their names, in whatever order the table has them', () => {
    put('CONTEXT.md', '## Contexts\n| Covers | Context | Glossary |\n|---|---|---|\n| `feed-joins` | Feed | `docs/feed/CONTEXT.md` |\n')
    glossary('docs/feed/CONTEXT.md')

    assert.deepEqual(glossariesFor({ root, subject: 'feed-joins' }).glossaries, ['docs/feed/CONTEXT.md'])
  })

  test('a table that lacks one of the columns is refused, with the column it lacks', () => {
    put('CONTEXT.md', '## Contexts\n| Context | File | Covers |\n|---|---|---|\n| Feed | `docs/feed/CONTEXT.md` | `feed-joins` |\n')

    assert.throws(() => glossariesFor({ root }), /CONTEXT\.md: the Contexts table has no "Glossary" column/)
  })

  // The index is written from the template and read by this script: the heading and the columns are one contract.
  test('the index template is an index this script reads', () => {
    put('CONTEXT.md', readFileSync(join(pluginRoot, 'templates', 'context-index.md'), 'utf8'))

    const sut = glossariesFor({ root, subject: '<feature slug>' })

    assert.deepEqual({ contexts: sut.contexts, matched: sut.matched }, { contexts: ['<Context>'], matched: true })
  })
})
