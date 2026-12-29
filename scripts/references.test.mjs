import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Stages point at plugin files by `${CLAUDE_PLUGIN_ROOT}/<path>`. A path that does not exist fails only
// when the stage runs, and a template missing from templates/README.md is one nobody knows to fill.
// The other end of a pointer is that something points: an agent no document dispatches, a rules file
// no document cites and a script nothing runs ship and do nothing. These are the two ends of every
// pointer; that one given stage carries one is not tested (docs/anatomy/test-anatomy.md).

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const PLUGIN_PATH = /\$\{CLAUDE_PLUGIN_ROOT\}\/([A-Za-z0-9_./-]+\.[a-z]+)/g

function markdownFiles(dir) {
  return readdirSync(join(root, dir), { recursive: true })
    .filter((path) => path.endsWith('.md'))
    .map((path) => join(dir, path))
}

const sources = ['skills', 'agents', 'commands', 'templates', 'docs'].flatMap(markdownFiles)

test('every ${CLAUDE_PLUGIN_ROOT} path a stage cites exists', () => {
  const missing = sources.flatMap((path) =>
    [...readFileSync(join(root, path), 'utf8').matchAll(PLUGIN_PATH)]
      .map(([, cited]) => cited.replace(/[.,;:)]+$/, ''))
      .filter((cited) => !existsSync(join(root, cited)))
      .map((cited) => `${path}: ${cited}`),
  )

  assert.deepEqual(missing, [])
})

test('every template is listed in templates/README.md', () => {
  const index = readFileSync(join(root, 'templates', 'README.md'), 'utf8')
  const unlisted = readdirSync(join(root, 'templates'))
    .filter((file) => file.endsWith('.md') && file !== 'README.md')
    .filter((file) => !index.includes(`\`${file}\``))

  assert.deepEqual(unlisted, [])
})

const textOf = (path) => readFileSync(join(root, path), 'utf8')
const documents = [...['skills', 'agents', 'commands', 'templates', 'docs', 'adapters'].flatMap(markdownFiles), 'README.md', 'AGENTS.md']
const namedOutside = (path, names) => documents.filter((other) => other !== path).some((other) => names.some((name) => textOf(other).includes(name)))

test('every agent is named by another document', () => {
  const agents = readdirSync(join(root, 'agents')).map((file) => join('agents', file))

  assert.deepEqual(agents.filter((path) => !namedOutside(path, [`\`${path.slice('agents/'.length, -'.md'.length)}\``])), [])
})

test('every file of a skill is cited by another document', () => {
  const skillFiles = markdownFiles('skills').filter((path) => !path.endsWith('/SKILL.md'))
  const ownFolder = (path) => path.split('/').slice(2).join('/')

  assert.deepEqual(skillFiles.filter((path) => !namedOutside(path, [ownFolder(path)])), [])
})

test('every script is cited by a document or named by another script', () => {
  const scripts = readdirSync(join(root, 'scripts')).filter((file) => file.endsWith('.mjs') && !file.endsWith('.test.mjs'))
  const namedByScript = (script) => scripts.filter((other) => other !== script).some((other) => new RegExp(`['/]${script.replace('.', '\\.')}'`).test(textOf(join('scripts', other))))

  assert.deepEqual(scripts.filter((script) => !namedOutside('', [`scripts/${script}`]) && !namedByScript(script)), [])
})

test('every command is listed in the README', () => {
  const commands = readdirSync(join(root, 'commands')).map((file) => file.replace(/\.md$/, ''))

  assert.deepEqual(commands.filter((name) => !textOf('README.md').includes(`\`/${name}\``)), [])
})
