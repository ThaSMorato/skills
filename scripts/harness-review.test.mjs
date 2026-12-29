import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// A second opinion in the other harness, and the measure of whether the project's instructions
// reached each harness, pass through scripts: one decides whether to offer the second review, one
// plants a sentinel, one measures, one installs the read-only profile. Each test holds a name or a
// command line a stage writes and one of those scripts reads, or the reverse.

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')

describe('the second opinion', () => {
  const secondOpinion = read('skills/change-review/second-opinion.md')
  const reviewFile = read('skills/change-review/review-file.md')

  // scripts/second-opinion.mjs parses --diff and --guidelines.
  test('the review calls the script that decides with the flags it parses', () => {
    assert.match(secondOpinion, /scripts\/second-opinion\.mjs" --diff \S.* --guidelines \S/)
  })

  // scripts/flow-state.mjs looks for the file by this name; scripts/retro-measure.mjs sums `not_in_first`.
  test('a second opinion has its own file and the fields the measuring script reads', () => {
    assert.deepEqual(
      {
        flag: read('commands/tm-review.md').includes('--second-opinion') && secondOpinion.includes('`--second-opinion`'),
        file: secondOpinion.includes('`.scratch/<feature-slug>/reviews/<NN>-<slug>.second-opinion.md`'),
        notInFirst: /^not_in_first: /m.test(reviewFile),
        opinion: /^opinion: first \| second$/m.test(reviewFile),
      },
      { flag: true, file: true, notInFirst: true, opinion: true },
    )
  })

  // scripts/second-opinion.mjs reads the section by its heading in the project's docs/guidelines.md.
  test('the guidelines router has the Risk paths section the script reads, and the generator fills it', () => {
    assert.deepEqual(
      { template: /^## \d+\. Risk paths/m.test(read('templates/guidelines.md')), generator: read('agents/guideline-generator.md').includes('`Risk paths`') },
      { template: true, generator: true },
    )
  })
})

describe('the project instructions reach both harnesses, measured', () => {
  // scripts/instructions-sentinel.mjs takes a command and --root.
  test('the guidelines stage plants the sentinel with the command line the script parses', () => {
    assert.match(read('agents/guideline-generator.md'), /node "\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/instructions-sentinel\.mjs" write --root \./)
  })

  // scripts/retro-measure.mjs prints the section under this name.
  test('the retro and the flow report read the sentinel check by the name the measuring script prints', () => {
    for (const path of ['skills/retro/SKILL.md', 'skills/flow-report/SKILL.md']) assert.match(read(path), /Instructions, per harness/, path)
  })
})

describe('the Codex review profile', () => {
  // scripts/codex-install-agents.mjs writes `tm-review.config.toml`, which `codex -p tm-review` loads.
  test('the setup and the README name the profile the installer writes', () => {
    assert.deepEqual(
      {
        file: read('adapters/codex/tm-setup.md').includes('`tm-review.config.toml`'),
        setup: read('adapters/codex/tm-setup.md').includes('`codex -p tm-review`'),
        readme: read('README.md').includes('`codex -p tm-review`'),
      },
      { file: true, setup: true, readme: true },
    )
  })
})
