import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

// The review of the accepted ADRs crosses four files: the command takes the flag, the analyzer reads
// the mode, the review file gives the record's shape, and the flow reads the record to offer the review
// again. Each token below is written in one of them and read in another.

const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')
const read = (path) => readFileSync(join(pluginRoot, path), 'utf8')
const COMMAND = 'commands/tm-adr-identify.md'
const ANALYZER = 'agents/adr-analyzer.md'
const REVIEW = 'skills/domain-model/adr-review.md'
const FLOW_CHECKS = 'skills/flow/gears.md'
const lacking = (token, ...paths) => paths.filter((path) => !read(path).includes(token))

describe('the review of the accepted ADRs', () => {
  test('the flag the command takes is the one the analyzer reads, and the flow offers', () => {
    assert.deepEqual(lacking('--review', COMMAND, ANALYZER, FLOW_CHECKS), [])
  })

  test('the analyzer in that mode follows the review file', () => {
    assert.deepEqual(lacking('${CLAUDE_PLUGIN_ROOT}/' + REVIEW, ANALYZER), [])
  })

  test('the record is written where the command and the flow look for it', () => {
    assert.deepEqual(lacking('`docs/validation/adr-review.md`', REVIEW, COMMAND, FLOW_CHECKS), [])
  })

  test('the commit the record keeps is the one the flow compares to tell the review is stale', () => {
    assert.deepEqual({ written: /^reviewed_commit: /m.test(read(REVIEW)), read: read(FLOW_CHECKS).includes('`reviewed_commit`') }, { written: true, read: true })
  })

  test('an ADR that left says where its decision lives now, in a field the template has', () => {
    assert.deepEqual({ field: /^moved-to: /m.test(read('templates/adr.md')), set: lacking('`moved-to`', COMMAND, REVIEW) }, { field: true, set: [] })
  })
})
