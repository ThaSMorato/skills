#!/usr/bin/env node
// A validator's verdict is for one version of what it read. This records that version part by part
// (each section of the second and third level, hashed), and says which parts changed since a recorded
// one, so the next run judges the delta and leaves the other parts with the verdict they had.
// Usage: node validated-state.mjs <document>...                          (prints the table to record)
//        node validated-state.mjs --since <validation file> <document>...  (prints the delta as JSON)
// No dependencies beyond the Node standard library.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const STATE_HEADING = '## Validated state'
const TOP = '(top)'
const FRONTMATTER = /^---\n[\s\S]*?\n---\n/
const SECTION_HEADING = /^#{2,3} (.+?)\s*$/
const FENCE = /^\s*(```|~~~)/
const STATE_ROW = /^\| (.+) \| ([0-9a-f]{12}) \|$/

const hashOf = (lines) => createHash('sha256').update(lines.join('\n').trim()).digest('hex').slice(0, 12)

// The frontmatter is left out: a revision number or a model id that moved is not what was judged.
function sectionsOf(text) {
  const sections = [{ heading: TOP, lines: [] }]
  let fenced = false
  for (const line of text.replace(FRONTMATTER, '').split('\n')) {
    if (FENCE.test(line)) fenced = !fenced
    const heading = fenced ? undefined : line.match(SECTION_HEADING)?.[1]
    if (heading) sections.push({ heading, lines: [] })
    else sections.at(-1).lines.push(line)
  }
  return sections
}

function numberRepeated(sections) {
  const seen = new Map()
  return sections.map(({ heading, lines }) => {
    const count = (seen.get(heading) ?? 0) + 1
    seen.set(heading, count)
    return { heading: count === 1 ? heading : `${heading} (${count})`, lines }
  })
}

/** Every part of the documents, as `<path>#<heading>`, with the hash of its text. */
export function validatedState({ root, documents }) {
  return documents.flatMap((document) =>
    numberRepeated(sectionsOf(readFileSync(join(root, document), 'utf8'))).map(({ heading, lines }) => ({ part: `${document}#${heading}`, sha256: hashOf(lines) })),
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
