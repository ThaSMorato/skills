import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

// Three stages drive a browser. How one is found, how its session is named and that it is closed when
// the checks end are written once, in the acceptance skill.

const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')
const read = (path) => readFileSync(join(pluginRoot, path), 'utf8')
const BROWSER = 'skills/acceptance/browser.md'
const headingsOf = (path) => read(path).split('\n').filter((line) => line.startsWith('## ')).map((line) => line.slice(3))

test('the closing of the browser is recorded under a section the acceptance record has', () => {
  const [, section] = read(BROWSER).match(/Record under `## ([^`]+)`/)

  assert.ok(headingsOf('skills/acceptance/SKILL.md').includes(section), `no "## ${section}" in the acceptance skill`)
})

test('the project\'s own browser is read from the table the router calls Data sources', () => {
  assert.deepEqual([BROWSER, 'templates/guidelines.md'].filter((path) => !read(path).includes('**Data sources**')), [])
})

