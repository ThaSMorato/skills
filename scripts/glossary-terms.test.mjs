import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { checkGlossary, countOccurrences, findDrift, readTerms, SUBCOMMANDS } from './glossary-terms.mjs'

// A glossary grows by what nobody removes: one of them reached 65 KB, past what one read returns. The
// mechanical side of the glossary bar is read by script: which entries are candidates to leave, where
// the code still says a word the glossary put under Avoid, and how often each candidate word is used.

const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')

describe('the glossary, read term by term', () => {
  let root
  const put = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  const glossary = (rows, header = '| Term | Definition | Avoid |') => put('CONTEXT.md', `# Glossary\n\n## Terms\n${header}\n|---|---|---|\n${rows.join('\n')}\n\n## Load-bearing terms\n### Lead\n- **First:** x\n`)
  const reasonsOf = (rows) => {
    glossary(rows)
    return checkGlossary({ root, glossary: 'CONTEXT.md' }).candidates.map(({ term, reason }) => `${term}: ${reason}`)
  }

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'glossary-terms-'))
  })

  afterEach(() => rmSync(root, { recursive: true, force: true }))

  describe('readTerms', () => {
    test('each row of the Terms table is a term, with its definition and the words to avoid', () => {
      glossary(['| Lead | A person who asked to be contacted | prospect, `contact request` |', '| Member | A person with an account | |'])

      assert.deepEqual(readTerms({ root, glossary: 'CONTEXT.md' }), [
        { term: 'Lead', definition: 'A person who asked to be contacted', avoid: ['prospect', 'contact request'] },
        { term: 'Member', definition: 'A person with an account', avoid: [] },
      ])
    })

    test('a glossary written before the Avoid column has terms that avoid nothing', () => {
      put('CONTEXT.md', '## Terms\n| Term | Definition |\n|---|---|\n| Lead | A person who asked to be contacted |\n')

      assert.deepEqual(readTerms({ root, glossary: 'CONTEXT.md' }), [{ term: 'Lead', definition: 'A person who asked to be contacted', avoid: [] }])
    })

    test('the terms come from the Terms section, wherever it sits among the others', () => {
      put('CONTEXT.md', '## Contexts\n| Context | Glossary | Covers |\n|---|---|---|\n| Feed | `docs/feed/CONTEXT.md` | `feed` |\n\n## Terms\n| Term | Definition |\n|---|---|\n| Member | A person with an account |\n')

      assert.deepEqual(readTerms({ root, glossary: 'CONTEXT.md' }).map(({ term }) => term), ['Member'])
    })

    test('the template of a glossary is a glossary this script reads', () => {
      put('CONTEXT.md', readFileSync(join(pluginRoot, 'templates', 'context.md'), 'utf8'))

      assert.deepEqual(readTerms({ root, glossary: 'CONTEXT.md' }).map(({ term, avoid }) => ({ term, avoids: avoid.length })), [{ term: '<Term>', avoids: 1 }])
    })
  })

  describe('checkGlossary', () => {
    test('a term defined in one plain line is no candidate', () => {
      assert.deepEqual(reasonsOf(['| Lead | A person who asked to be contacted |  |']), [])
    })

    test('a definition that names code is an implementation detail', () => {
      assert.deepEqual(reasonsOf(['| Lead | A row of `lead_requests` built by `LeadFactory` |  |']), ['Lead: implementation detail'])
    })

    test('a definition that carries a number is a value, which lives in a requirement', () => {
      assert.deepEqual(reasonsOf(['| Trial | The first 14 days of a membership |  |']), ['Trial: value'])
    })

    test('an id, a version or a date in a definition is not a value', () => {
      assert.deepEqual(reasonsOf(['| Trial | What RF-012 and ADR-0007 call the v2 membership, since 2026-11-05 |  |']), [])
    })

    test('a definition longer than one line is two definitions or an explanation', () => {
      assert.deepEqual(reasonsOf([`| Lead | ${'A person who asked to be contacted about one listing. '.repeat(5)} |  |`]), ['Lead: longer than a line'])
    })

    test('a term written twice is one of them too many', () => {
      assert.deepEqual(reasonsOf(['| Lead | A person who asked |  |', '| lead | Someone to contact |  |']), ['lead: defined twice'])
    })

    test('a term that another entry tells everyone to avoid contradicts the glossary', () => {
      assert.deepEqual(reasonsOf(['| Lead | A person who asked | prospect |', '| Prospect | A person who may ask |  |']), ['Prospect: avoided by Lead'])
    })

    test('it reports the size of the glossary, for the before and after of a pruning', () => {
      glossary(['| Lead | A person who asked |  |'])

      const sut = checkGlossary({ root, glossary: 'CONTEXT.md' })

      assert.deepEqual({ terms: sut.terms, bytes: sut.bytes }, { terms: 1, bytes: readFileSync(join(root, 'CONTEXT.md')).length })
    })
  })

  describe('findDrift and countOccurrences', () => {
    const avoiding = () => glossary(['| Lead | A person who asked | prospect, contact request |'])

    test('a word to avoid is found in an identifier, however the identifier joins its words', () => {
      avoiding()
      put('src/leads.ts', 'const contactRequest = 1\nconst contact_request_id = 2\nclass ContactRequestMailer {}\nconst contact = 3\n')

      assert.deepEqual(findDrift({ root, glossary: 'CONTEXT.md' }), [{ avoid: 'contact request', use: 'Lead', hits: [{ file: 'src/leads.ts', lines: [1, 2, 3] }] }])
    })

    test('it is found in the text a user reads, plural included, and never inside another word', () => {
      avoiding()
      put('app/views/mail.erb', '<p>Your prospects are waiting</p>\n<p>A prospective buyer</p>\n')

      assert.deepEqual(findDrift({ root, glossary: 'CONTEXT.md' })[0].hits, [{ file: 'app/views/mail.erb', lines: [1] }])
    })

    test('the glossaries, the documents of the flow and installed packages are not searched', () => {
      avoiding()
      for (const path of ['docs/product/prd.md', '.scratch/x/brief.md', 'node_modules/pkg/index.js', 'docs/feed/CONTEXT.md']) put(path, 'a prospect\n')

      assert.deepEqual(findDrift({ root, glossary: 'CONTEXT.md' }), [])
    })

    test('candidates for one term are counted side by side, so the word the code already uses is seen', () => {
      put('src/a.ts', 'const lead = 1\nconst leads = [lead]\n')
      put('src/b.ts', 'const prospect = 1\n')

      assert.deepEqual(countOccurrences({ root, candidates: ['lead', 'prospect', 'contact request'] }), [
        { candidate: 'lead', occurrences: 3, files: 1 },
        { candidate: 'prospect', occurrences: 1, files: 1 },
        { candidate: 'contact request', occurrences: 0, files: 0 },
      ])
    })
  })
})

// The glossary bar tells the reader which reasons the script prints and how to call it; the stages call
// it by subcommand. Each of those words is written in a document and in the script.
describe('the glossary bar and the script behind it', () => {
  const read = (path) => readFileSync(join(pluginRoot, path), 'utf8')
  const BAR = 'skills/domain-model/glossary-bar.md'
  const documents = ['skills', 'commands', 'agents'].flatMap((folder) =>
    readdirSync(join(pluginRoot, folder), { recursive: true }).filter((file) => String(file).endsWith('.md')).map((file) => `${folder}/${file}`),
  )

  test('every reason the script gives is one the bar explains', () => {
    const root = mkdtempSync(join(tmpdir(), 'glossary-terms-'))
    const rows = ['| Lead | A row of `lead_requests` | prospect |', '| Trial | The first 14 days |  |', `| Deal | ${'x'.repeat(201)} |  |`, '| lead | Again |  |', '| Prospect | May ask |  |']
    writeFileSync(join(root, 'CONTEXT.md'), `## Terms\n| Term | Definition | Avoid |\n|---|---|---|\n${rows.join('\n')}\n`)
    const reasons = [...new Set(checkGlossary({ root, glossary: 'CONTEXT.md' }).candidates.map(({ reason }) => reason.replace(/^avoided by .+$/, 'avoided by <term>')))]
    rmSync(root, { recursive: true, force: true })

    assert.deepEqual({ count: reasons.length, unexplained: reasons.filter((reason) => !read(BAR).includes(`\`${reason}\``)) }, { count: 5, unexplained: [] })
  })

  test('every call of the script in a document names a subcommand it has', () => {
    const calls = documents.flatMap((path) => [...read(path).matchAll(/scripts\/glossary-terms\.mjs" ([a-z]+)/g)].map(([, subcommand]) => ({ path, subcommand })))

    assert.deepEqual({ called: calls.length > 0, unknown: calls.filter(({ subcommand }) => !SUBCOMMANDS.includes(subcommand)) }, { called: true, unknown: [] })
  })

  test('the column of words to avoid has one name in the template, in the bar and in the two lenses that look for them', () => {
    const lacking = ['templates/context.md', BAR, 'skills/doc-validate/SKILL.md', 'agents/review-standards.md'].filter((path) => !read(path).includes('`Avoid`') && !read(path).includes('| Avoid |'))

    assert.deepEqual(lacking, [])
  })
})
