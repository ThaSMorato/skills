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
const textOf = (path) => readFileSync(join(root, path), 'utf8')

test('every ${CLAUDE_PLUGIN_ROOT} path a stage cites exists', () => {
  const missing = sources.flatMap((path) =>
    [...textOf(path).matchAll(PLUGIN_PATH)]
      .map(([, cited]) => cited.replace(/[.,;:)]+$/, ''))
      .filter((cited) => !existsSync(join(root, cited)))
      .map((cited) => `${path}: ${cited}`),
  )

  assert.deepEqual(missing, [])
})

test('every template is listed in templates/README.md', () => {
  const index = textOf('templates/README.md')
  const unlisted = readdirSync(join(root, 'templates'))
    .filter((file) => file.endsWith('.md') && file !== 'README.md')
    .filter((file) => !index.includes(`\`${file}\``))

  assert.deepEqual(unlisted, [])
})

const documents = [...['skills', 'agents', 'commands', 'templates', 'docs', 'adapters'].flatMap(markdownFiles), 'README.md', 'AGENTS.md']
const textOfDocument = new Map(documents.map((path) => [path, textOf(path)]))
const documentsNaming = (name) => documents.filter((path) => textOfDocument.get(path).includes(name))

test('every agent is named by another document', () => {
  const agents = readdirSync(join(root, 'agents')).map((file) => join('agents', file))
  const nameOf = (path) => path.slice('agents/'.length, -'.md'.length)

  assert.deepEqual(agents.filter((path) => documentsNaming(`\`${nameOf(path)}\``).every((other) => other === path)), [])
})

// A file is cited by its name from inside its own skill (`rules/naming.md`), and by its path from outside.
test('every file of a skill is cited by another document', () => {
  const insideASkill = (path) => path.split('/').length > 2
  const skillFiles = markdownFiles('skills').filter((path) => insideASkill(path) && !path.endsWith('/SKILL.md'))
  const skillFolderOf = (path) => path.split('/').slice(0, 2).join('/') + '/'
  const isCited = (path) => {
    const insideItsSkill = path.slice(skillFolderOf(path).length)
    const bySibling = documentsNaming(insideItsSkill).some((other) => other !== path && other.startsWith(skillFolderOf(path)))
    return bySibling || documentsNaming(path).some((other) => other !== path)
  }

  assert.deepEqual(skillFiles.filter((path) => !isCited(path)), [])
})

test('every script is cited by a document or named by another script', () => {
  const scripts = readdirSync(join(root, 'scripts')).filter((file) => file.endsWith('.mjs') && !file.endsWith('.test.mjs'))
  const namedByScript = (script) => scripts.filter((other) => other !== script).some((other) => new RegExp(`['/]${script.replace('.', '\\.')}'`).test(textOf(join('scripts', other))))

  assert.deepEqual(scripts.filter((script) => documentsNaming(`scripts/${script}`).length === 0 && !namedByScript(script)), [])
})

// Codex has no tool search: a document that names one harness's tool as the way to find a browser, or
// a documentation tool, sends the other harness nowhere.
test('no document names the tool search only one harness has', () => {
  assert.deepEqual(sources.filter((path) => textOf(path).includes('ToolSearch')), [])
})

// A stage that sends the owner to `/tm-something` sends them to a command file the harness loads.
test('every command a document names is a command the plugin has', () => {
  const unknown = sources.flatMap((path) => [...new Set([...textOf(path).matchAll(/(?<![\w/.-])\/(tm-[a-z0-9]+(?:-[a-z0-9]+)*)/g)].map(([, name]) => name))].filter((name) => !existsSync(join(root, 'commands', `${name}.md`))).map((name) => `${path}: /${name}`))

  assert.deepEqual(unknown, [])
})

test('every command is listed in the README', () => {
  const commands = readdirSync(join(root, 'commands')).map((file) => file.replace(/\.md$/, ''))

  assert.deepEqual(commands.filter((name) => !textOf('README.md').includes(`\`/${name}\``)), [])
})
