#!/usr/bin/env node
// Says which glossary applies to a piece of work. The root `CONTEXT.md` is the door every stage opens:
// with one context it is the glossary; with several it is the index of glossaries, whose `## Contexts`
// table names each context, the file that holds its glossary and what it covers (feature slugs, and
// folders written with a closing slash). A glossary in another repository is named by a URL or a path
// that leaves this root, and is never looked for on this disk.
// Usage: node glossary.mjs [<feature slug or path>] [--root <dir>]   (prints JSON)
// No dependencies beyond the Node standard library.

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const DOOR = 'CONTEXT.md'
const CONTEXTS_SECTION = /^## Contexts[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m
const TERMS_SECTION = /^## Terms\b/m
const SEPARATOR_ROW = /^\|\s*:?-+/
const IN_BACKTICKS = /`([^`]+)`/g
const OUTSIDE_THIS_ROOT = /^(?:[a-z]+:\/\/|\.\.\/|\/)/

const cellsOf = (row) => row.split('|').slice(1, -1).map((cell) => cell.trim())
const quoted = (cell) => [...cell.matchAll(IN_BACKTICKS)].map(([, text]) => text)

function columnAt(header, name) {
  const at = header.indexOf(name)
  if (at === -1) throw new Error(`${DOOR}: the Contexts table has no "${name}" column`)
  return at
}

function contextsIn(indexText) {
  const table = indexText.match(CONTEXTS_SECTION)?.[1] ?? ''
  const [header, ...rows] = table.split('\n').filter((line) => line.startsWith('|') && !SEPARATOR_ROW.test(line)).map(cellsOf)
  if (!header) return []
  const [name, glossary, covered] = ['Context', 'Glossary', 'Covers'].map((column) => columnAt(header, column))
  return rows.map((cells) => ({ name: cells[name], glossary: quoted(cells[glossary])[0] ?? cells[glossary], covers: quoted(cells[covered]) }))
}

// A folder covers what is under it; anything else is a name, and covers only itself.
function covers(entry, subject) {
  return entry.endsWith('/') ? subject.startsWith(entry) : subject === entry
}

/** The glossaries to read for a piece of work, in reading order, and the contexts they belong to. */
export function glossariesFor({ root, subject }) {
  const door = join(root, DOOR)
  if (!existsSync(door)) return { glossaries: [], contexts: [], matched: false, missing: [] }
  const indexText = readFileSync(door, 'utf8')
  const contexts = contextsIn(indexText)
  if (contexts.length === 0) return { glossaries: [DOOR], contexts: [], matched: true, missing: [] }
  const covering = subject ? contexts.filter((context) => context.covers.some((entry) => covers(entry, subject))) : []
  const read = covering.length ? covering : contexts
  const sharedTerms = TERMS_SECTION.test(indexText) ? [DOOR] : []
  return {
    glossaries: [...sharedTerms, ...read.map(({ glossary }) => glossary)],
    contexts: read.map(({ name }) => name),
    matched: covering.length > 0,
    missing: read.map(({ glossary }) => glossary).filter((glossary) => !OUTSIDE_THIS_ROOT.test(glossary) && !existsSync(join(root, glossary))),
  }
}

function parseArgs(argv) {
  const at = argv.indexOf('--root')
  const root = at === -1 ? process.cwd() : argv[at + 1]
  const [subject] = argv.filter((arg, index) => !arg.startsWith('--') && (at === -1 || index !== at + 1))
  return { root, subject }
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    console.log(JSON.stringify(glossariesFor(parseArgs(process.argv.slice(2))), null, 2))
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
