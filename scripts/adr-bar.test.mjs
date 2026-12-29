import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// An ADR is a commitment that is expensive to walk back. Two projects were sent to the ADR sweep on
// every amendment (60 hand-offs in three days): the bar was worded in four places, the one that gates
// without the cost of reversing, and a changed decision was called a regression. The bar has one home,
// and a regression is a contradicted ADR, which the validator finds by the ADR's own fields.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const frontmatterKeysOf = (path) => (read(path).match(/^(?:<!--[\s\S]*?-->\n+)?---\n([\s\S]*?)\n---\n/)?.[1] ?? '').match(/^[a-z_-]+(?=:)/gm) ?? []

const BAR = 'skills/domain-model/adr-bar.md'
const LIVING_RULES = 'skills/doc-validate/living.md'
const BAR_WORDED_AGAIN = /\*\*evident\*\*|hard to reverse|surprising without context|a real trade-off|lasts months|\b3[ -]E(?:'?s)?\b/i

function markdownFiles(dir) {
  return readdirSync(join(root, dir), { recursive: true })
    .filter((path) => path.endsWith('.md'))
    .map((path) => join(dir, path))
}

test('the ADR bar is worded in its own file and nowhere else', () => {
  const sources = ['skills', 'agents', 'commands', 'templates', 'docs'].flatMap(markdownFiles).concat('README.md')

  assert.deepEqual(sources.filter((path) => path !== BAR && BAR_WORDED_AGAIN.test(read(path))), [])
})

test('no command calls a changed decision a regression', () => {
  assert.deepEqual(markdownFiles('commands').filter((path) => /is a regression/.test(read(path))), [])
})

// The validator opens the index `adr-linker` writes, and selects by fields of the ADR's frontmatter.
test('the validator finds a contradicted ADR through the index and the fields an ADR carries', () => {
  const validator = read(LIVING_RULES)
  const adrFields = frontmatterKeysOf('templates/adr.md')

  assert.deepEqual(
    {
      index: ['agents/adr-linker.md', LIVING_RULES].filter((path) => !read(path).includes('`docs/adr/index.md`')),
      fields: ['status', 'scope', 'requirements', 'features'].filter((field) => !adrFields.includes(field) || !validator.includes(`\`${field}`)),
    },
    { index: [], fields: [] },
  )
})
