// A passage written in two documents is edited in one and left behind in the other. This is the
// ratchet against the literal copy: a line of `MIN_BYTES` or more is written in one document of the
// plugin's source. `copied-lines.json` lists the lines copied on purpose (a note every stage skill
// opens with, a field every artifact carries) with how many documents hold each, and that number
// follows the documents: it is refused when it keeps slack, and when the line spread without it.
// The same sense in other words is not seen here: that is the review's to find.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const MIN_BYTES = 120
export const EXCEPTIONS_FILE = 'scripts/copied-lines.json'
const FOLDERS = ['skills', 'commands', 'agents', 'templates']
const ONE_HOME = 'Keep it in one document and point at it from the others'

// The first that applies is the one reported: a line has one thing to do about its copies.
const PROBLEMS = [
  {
    problem: 'single',
    applies: ({ copies, recorded }) => recorded !== undefined && copies <= 1,
    advice: () => `no longer copied. Remove its entry from ${EXCEPTIONS_FILE}.`,
  },
  {
    problem: 'copied',
    applies: ({ copies, recorded }) => recorded === undefined && copies > 1,
    advice: ({ copies }) => `written in ${copies} documents and not in ${EXCEPTIONS_FILE}. ${ONE_HOME}.`,
  },
  {
    problem: 'shrank',
    applies: ({ copies, recorded }) => copies < recorded,
    advice: ({ copies, recorded }) => `written in ${copies} documents, under the ${recorded} recorded in ${EXCEPTIONS_FILE}. Lower the number to ${copies}.`,
  },
  {
    problem: 'spread',
    applies: ({ copies, recorded }) => copies > recorded,
    advice: ({ copies, recorded }) =>
      `written in ${copies} documents, over the ${recorded} recorded in ${EXCEPTIONS_FILE}. ${ONE_HOME}, or raise the number to ${copies} in this same diff, where the review sees it.`,
  },
]

const markdownIn = (root, folder) => readdirSync(join(root, folder), { recursive: true }).filter((path) => path.endsWith('.md')).map((path) => join(folder, path))
const sourceDocuments = (root) => FOLDERS.filter((folder) => existsSync(join(root, folder))).flatMap((folder) => markdownIn(root, folder))
const longLinesOf = (text) => new Set(text.split('\n').map((line) => line.trim()).filter((line) => Buffer.byteLength(line) >= MIN_BYTES))

/** Every long line of the source, with the documents it is written in. */
export function documentsByLine(root) {
  const documents = new Map()
  for (const document of sourceDocuments(root)) {
    for (const line of longLinesOf(readFileSync(join(root, document), 'utf8'))) documents.set(line, [...(documents.get(line) ?? []), document])
  }
  return documents
}

/** What the ratchet refuses: one entry per line, with the documents that hold it and what to do about it. */
export function checkCopiedLines({ root, exceptions }) {
  const written = documentsByLine(root)
  const lines = [...new Set([...written.keys(), ...Object.keys(exceptions)])]
  return lines.flatMap((line) => {
    const documents = (written.get(line) ?? []).sort()
    const counted = { copies: documents.length, recorded: exceptions[line] }
    const found = PROBLEMS.find(({ applies }) => applies(counted))
    return found ? [{ line, documents, problem: found.problem, message: `"${line.slice(0, 80)}…" (${documents.join(', ')}): ${found.advice(counted)}` }] : []
  })
}
