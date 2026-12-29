import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// The stages that look back write a report and stop. A finding carries its level (the plugin's flow,
// this repo's skills, its code), the reports count their findings by level and record themselves, so
// the cross-project report finds them. These are the tokens that pass between those stages, the
// reports and the scripts.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const REGISTRY = '${CLAUDE_PLUGIN_ROOT}/scripts/report-registry.mjs'

function markdownFiles(dir) {
  return readdirSync(join(root, dir), { recursive: true })
    .filter((path) => path.endsWith('.md'))
    .map((path) => join(dir, path))
}

// scripts/report-registry.mjs copies the `findings` counts of a report into the registry.
test('the three levels are the ones the analyst tags a finding with and both reports count', () => {
  const levels = read('skills/retro/levels.md')

  assert.deepEqual(
    {
      levels: ['`flow`', '`repo-skill`', '`repo-code`'].filter((level) => !levels.includes(level)),
      tag: /^- tag: flow \| repo-skill \| repo-code$/m.test(read('agents/session-segment-analyst.md')),
      retro: /^findings: \{flow: <n>, repo-skill: <n>, repo-code: <n>, product: <n>\}$/m.test(read('templates/retro.md')),
      metaRetro: /^findings: \{flow: <n>, repo-skill: <n>, repo-code: <n>\}$/m.test(read('templates/meta-retro.md')),
    },
    { levels: [], tag: true, retro: true, metaRetro: true },
  )
})

test('no document tags a finding with the old two levels', () => {
  const sources = [...['skills', 'agents', 'commands', 'templates', 'adapters'].flatMap(markdownFiles), 'README.md']

  assert.deepEqual(sources.filter((path) => /tag: flow \| project|`flow` \/ `project`|`flow` or `project`/.test(read(path))), [])
})

// The harness gives an agent only the tools its frontmatter lists.
test('the analyst of a session has no tool that writes', () => {
  assert.doesNotMatch(read('agents/session-segment-analyst.md'), /^tools: .*\b(Edit|Write)\b/m)
})

// scripts/report-registry.mjs takes `record <report file>` or `list`.
test('every report records itself, and the cross-project report lists the registry, with the subcommands the script parses', () => {
  assert.deepEqual(
    {
      retro: read('skills/retro/SKILL.md').includes(`${REGISTRY}" record`),
      session: read('commands/tm-session-analyze.md').includes(`${REGISTRY}" record`),
      flowReport: read('skills/flow-report/SKILL.md').includes(`${REGISTRY}" list`),
    },
    { retro: true, session: true, flowReport: true },
  )
})

test('the state the flow-state script gives a finished feature is the one the implement stage looks for', () => {
  assert.deepEqual(
    { script: read('scripts/flow-state.mjs').includes("'awaiting-retro'"), implement: read('skills/implement/final-verification.md').includes('`awaiting-retro`') },
    { script: true, implement: true },
  )
})

// The verifier writes the verdict into the review file, the review its count into the frontmatter,
// and the retro reads the verdict to rank the finding.
test('a pre-existing finding that a new one copies carries a verdict the retro reads', () => {
  const verdict = 'pre-existing (precedent of <n>)'

  assert.deepEqual(
    {
      verdict: ['agents/review-verifier.md', 'skills/retro/SKILL.md'].filter((path) => !read(path).includes(verdict)),
      counted: /^precedents: <n>/m.test(read('agents/review-verifier.md')),
      review: read('skills/change-review/SKILL.md').includes('`precedents`'),
    },
    { verdict: [], counted: true, review: true },
  )
})
