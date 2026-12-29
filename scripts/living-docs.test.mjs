import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// A living document describes the system now, and every effort amends it: a writer that can only
// rewrite the whole file erases what earlier efforts decided. What belongs to one effort (its
// milestone, its acceptance criteria) lives in `.scratch/<effort>/` and is absorbed into the living
// docs as rules once delivered, so no living document carries a criterion.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const frontmatterOf = (path) => read(path).match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? ''
const headingsOf = (path) => read(path).match(/^## .*$/gm) ?? []

const LIVING_WRITERS = ['prd-writer', 'hld-writer', 'component-mapper', 'boundary-architect', 'fdd-writer', 'decomposer']
const LIVING_TEMPLATES = ['fdd.md', 'prd.md', 'hld.md', 'components.md', 'boundaries.md', 'features-index.md', 'feature-readme.md']

function markdownFiles(dir) {
  return readdirSync(join(root, dir), { recursive: true })
    .filter((path) => path.endsWith('.md'))
    .map((path) => join(dir, path))
}

// The harness gives an agent only the tools its frontmatter lists.
test('every writer of a living document can amend it by section', () => {
  const withoutEdit = LIVING_WRITERS.filter((agent) => !/^tools:.*\bEdit\b/m.test(frontmatterOf(`agents/${agent}.md`)))

  assert.deepEqual(withoutEdit, [])
})

// The stages read a criterion and a milestone from `.scratch/<effort>/`, where their own templates put them.
test('no living-document template carries acceptance criteria, a milestone or a milestone tag', () => {
  const effortOnly = /^## (Acceptance criteria|First milestone)\b/
  const carrying = LIVING_TEMPLATES.flatMap((template) => [
    ...headingsOf(`templates/${template}`).filter((heading) => effortOnly.test(heading)).map((heading) => `${template}: ${heading}`),
    ...(/`M1`|`M2`/.test(read(`templates/${template}`)) ? [`${template}: a milestone tag`] : []),
  ])

  assert.deepEqual(carrying, [])
})

// `skills/acceptance/absorb.md` writes each delivered criterion under this section.
test('the FDD has the Rules section the delivered criteria are absorbed into', () => {
  assert.deepEqual(
    { template: headingsOf('templates/fdd.md').some((heading) => heading.startsWith('## Rules')), absorbedInto: read('skills/acceptance/absorb.md').includes('`## Rules`') },
    { template: true, absorbedInto: true },
  )
})

test('what belongs to one effort has its own templates', () => {
  const templates = readdirSync(join(root, 'templates'))

  assert.deepEqual(['scope.md', 'criteria.md', 'feature-readme.md'].filter((name) => !templates.includes(name)), [])
})

// Criteria now live per effort, so a stage that still reads them from the FDD finds a section that
// is no longer there.
test('no stage reads acceptance criteria from the FDD', () => {
  const FDD_CRITERION = /FDD('s)? (acceptance )?criteri|criteri\w* (of|in|from) the FDD|FDD AC\b/i
  const sources = [...markdownFiles('commands'), ...markdownFiles('skills'), ...markdownFiles('agents'), ...markdownFiles('templates'), 'README.md']
    .filter((path) => path !== 'commands/tm-docs-migrate.md')
  const stale = sources.filter((path) => FDD_CRITERION.test(read(path)))

  assert.deepEqual(stale, [])
})

// The finding code is written into the validation file, and `living.md` gives its rules by the code.
test('doc validation has a finding code for a regression and a pair for the criteria of an effort', () => {
  const skill = read('skills/doc-validate/SKILL.md')

  assert.deepEqual(
    { regression: /\| `RG-N` \|/.test(skill), regressionRules: read('skills/doc-validate/living.md').includes('`RG-N`'), criteriaPair: /\| `scope → criteria` \|/.test(skill) },
    { regression: true, regressionRules: true, criteriaPair: true },
  )
})
