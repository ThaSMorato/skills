#!/usr/bin/env node
// A validator's verdict is for one version of what it read. This records that version part by part
// (the frontmatter fields the rules are chosen by, and each section of the second and third level,
// hashed), and says which parts changed since a recorded one, so the next run judges the delta and leaves the other parts with the verdict they had.
// Usage: node validated-state.mjs <document>...                          (prints the table to record)
//        node validated-state.mjs --since <validation file> <document>...  (prints the delta as JSON)
// No dependencies beyond the Node standard library.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const STATE_HEADING = '## Validated state'
const TOP = '(top)'
const FRONTMATTER_PART = '(frontmatter)'
// The parts no heading of the document opens: their name is this script's, not the author's.
export const PARTS_WITH_NO_HEADING = [TOP, FRONTMATTER_PART]
// A run rewrites these, the gate sets the status after the verdict, and the count of SIs follows a body
// that is recorded part by part: none of them is what was judged.
const MOVES_BY_ITSELF = ['revision', 'plan_revision', 'model', 'plugin_version', 'harness', 'instructions', 'status', 'sis_planned']
const FIELD = /^([A-Za-z_][\w-]*):/
const FRONTMATTER = /^---\n[\s\S]*?\n---\n/
const SECTION_HEADING = /^#{2,3} (.+?)\s*$/
const FENCE = /^\s*(```|~~~)/
const STATE_ROW = /^\| (.+) \| ([0-9a-f]{12}) \|$/

const hashOf = (lines) => createHash('sha256').update(lines.join('\n').trim()).digest('hex').slice(0, 12)

// A field with the lines written under it: a list, a folded text.
function fieldsOf(lines) {
  const fields = []
  for (const line of lines) {
    const name = line.match(FIELD)?.[1]
    if (name) fields.push({ name, lines: [line] })
    else fields.at(-1)?.lines.push(line)
  }
  return fields
}

// The lines of a frontmatter a verdict stands on: a field that moves by itself is left out, and the
// rest is read in the order of the names, so the same fields written in another order are the same.
function judgedFields(lines) {
  const judged = fieldsOf(lines).filter(({ name }) => !MOVES_BY_ITSELF.includes(name))
  return judged.sort((one, other) => one.name.localeCompare(other.name)).flatMap((field) => field.lines)
}

// A frontmatter ends on its closing fence and the line break after it.
const betweenTheFences = (frontmatter) => frontmatter.split('\n').slice(1, -2)

function sectionsOf(text) {
  const frontmatter = text.match(FRONTMATTER)?.[0] ?? ''
  const body = text.slice(frontmatter.length)
  const linesBefore = frontmatter.split('\n').length - 1
  const fields = frontmatter ? [{ heading: FRONTMATTER_PART, firstLine: 2, lines: betweenTheFences(frontmatter) }] : []
  const sections = [...fields, { heading: TOP, firstLine: linesBefore + 1, lines: [] }]
  let fenced = false
  body.split('\n').forEach((line, index) => {
    if (FENCE.test(line)) fenced = !fenced
    const heading = fenced ? undefined : line.match(SECTION_HEADING)?.[1]
    if (heading) sections.push({ heading, firstLine: linesBefore + index + 2, lines: [] })
    else sections.at(-1).lines.push(line)
  })
  return sections
}

function numberRepeated(sections) {
  const seen = new Map()
  return sections.map((section) => {
    const count = (seen.get(section.heading) ?? 0) + 1
    seen.set(section.heading, count)
    return { ...section, heading: count === 1 ? section.heading : `${section.heading} (${count})` }
  })
}

/** The parts of a document as a validator records them: each with its heading, its lines and the file line its text starts at. */
export function documentParts(text) {
  return numberRepeated(sectionsOf(text))
}

const judgedLinesOf = ({ heading, lines }) => (heading === FRONTMATTER_PART ? judgedFields(lines) : lines)
const holdsSomethingJudged = (part) => part.heading !== FRONTMATTER_PART || judgedLinesOf(part).length > 0

/** Every part of the documents, as `<path>#<heading>`, with the hash of what a verdict stands on in it. */
export function validatedState({ root, documents }) {
  return documents.flatMap((document) =>
    documentParts(readFileSync(join(root, document), 'utf8')).filter(holdsSomethingJudged).map((part) => ({ part: `${document}#${part.heading}`, sha256: hashOf(judgedLinesOf(part)) })),
  )
}

/** The table a validator writes under `## Validated state`. */
export function renderState(state) {
  return ['| Part | sha256 |', '|---|---|', ...state.map(({ part, sha256 }) => `| ${part} | ${sha256} |`)].join('\n')
}

function recordedIn(validation) {
  const section = validation.split(`${STATE_HEADING}\n`)[1]?.split(/^## /m)[0]
  if (section === undefined) return undefined
  return new Map(section.split('\n').flatMap((line) => (STATE_ROW.test(line) ? [line.match(STATE_ROW).slice(1, 3)] : [])))
}

/** What changed between the state a validation recorded and the documents as they are now. */
export function deltaSince({ validation, current }) {
  const recorded = recordedIn(validation)
  if (!recorded) return { recorded: false }
  const now = new Map(current.map(({ part, sha256 }) => [part, sha256]))
  const kept = [...now.keys()].filter((part) => recorded.has(part))
  return {
    recorded: true,
    changed: kept.filter((part) => recorded.get(part) !== now.get(part)),
    added: [...now.keys()].filter((part) => !recorded.has(part)),
    removed: [...recorded.keys()].filter((part) => !now.has(part)),
    unchanged: kept.filter((part) => recorded.get(part) === now.get(part)).length,
  }
}

function parseArgs(argv) {
  const sinceAt = argv.indexOf('--since')
  const since = sinceAt === -1 ? undefined : argv[sinceAt + 1]
  const documents = argv.filter((arg, index) => !arg.startsWith('--') && (sinceAt === -1 || index !== sinceAt + 1))
  if (documents.length === 0 || (sinceAt !== -1 && !since)) throw new Error('Usage: node validated-state.mjs [--since <validation file>] <document>...')
  return { since, documents }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { since, documents } = parseArgs(process.argv.slice(2))
  const current = validatedState({ root: process.cwd(), documents })
  console.log(since ? JSON.stringify(deltaSince({ validation: readFileSync(since, 'utf8'), current }), null, 2) : renderState(current))
}
