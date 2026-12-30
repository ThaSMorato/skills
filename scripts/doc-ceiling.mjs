// The size ceiling of the plugin's own documents, a ratchet with two heights. One read in Codex
// returns 40,000 bytes, so a document past that never arrives whole: that limit has no exception.
// Below it sits a target, with a list of the documents already over it (`doc-ceiling.json`) and the
// size each had when it was listed. A recorded size only goes down: a document that grew is refused,
// and so is one that shrank while its number kept the slack to grow back.
// A document is measured as Codex reads it, in the generated package, once per source file: the
// largest of its copies. `scripts/doc-size.mjs` is another check, for the living documents of the
// repository that uses the plugin.

import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { sourceOf } from './build-codex.mjs'

export const READ_LIMIT_BYTES = 40_000
export const TARGET_BYTES = 10_000
export const EXCEPTIONS_FILE = 'scripts/doc-ceiling.json'

// A script is run and a manifest is parsed; only prose is read, and an agent's TOML is its prompt.
const DOCUMENT = /\.md$|^agents\/[^/]+\.toml$/
const AS_READ = 'bytes as Codex reads it'

// The first that applies is the one reported: a document has one thing to do about its size.
const PROBLEMS = [
  { problem: 'gone', applies: ({ bytes }) => bytes === undefined, advice: () => `not in the package. Remove its entry from ${EXCEPTIONS_FILE}.` },
  {
    problem: 'over-read-limit',
    applies: ({ bytes }) => bytes > READ_LIMIT_BYTES,
    advice: ({ bytes }) => `${bytes} ${AS_READ}, over the ${READ_LIMIT_BYTES} one read returns. Cut it or split it: no entry in ${EXCEPTIONS_FILE} lifts this limit.`,
  },
  {
    problem: 'over-target',
    applies: ({ bytes, recorded }) => recorded === undefined && bytes > TARGET_BYTES,
    advice: ({ bytes }) => `${bytes} ${AS_READ}, over the ${TARGET_BYTES} target and not in ${EXCEPTIONS_FILE}. Cut it back to the target.`,
  },
  {
    problem: 'inside-target',
    applies: ({ bytes, recorded }) => recorded !== undefined && bytes <= TARGET_BYTES,
    advice: ({ bytes }) => `${bytes} ${AS_READ}, inside the ${TARGET_BYTES} target. Remove its entry from ${EXCEPTIONS_FILE}.`,
  },
  {
    problem: 'shrank',
    applies: ({ bytes, recorded }) => bytes < recorded,
    advice: ({ bytes, recorded }) => `${bytes} ${AS_READ}, under the ${recorded} recorded in ${EXCEPTIONS_FILE}. Lower the number to ${bytes}.`,
  },
  {
    problem: 'grew',
    applies: ({ bytes, recorded }) => bytes > recorded,
    advice: ({ bytes, recorded }) => `${bytes} ${AS_READ}, over the ${recorded} recorded in ${EXCEPTIONS_FILE}. Cut it back, or raise the number to ${bytes} in this same diff, where the review sees it.`,
  },
]

/** The bytes of each source document as Codex reads it: the largest of its copies in the package. */
export function documentSizes(packageDir) {
  const sizes = {}
  for (const path of readdirSync(packageDir, { recursive: true }).filter((path) => DOCUMENT.test(path))) {
    const document = sourceOf(path)
    sizes[document] = Math.max(sizes[document] ?? 0, statSync(join(packageDir, path)).size)
  }
  return sizes
}

/** What the ratchet refuses: one entry per document, with the size measured and what to do about it. */
export function checkCeiling({ packageDir, exceptions }) {
  const sizes = documentSizes(packageDir)
  const documents = [...new Set([...Object.keys(sizes), ...Object.keys(exceptions)])].sort()
  return documents.flatMap((document) => {
    const measured = { bytes: sizes[document], recorded: exceptions[document] }
    const found = PROBLEMS.find(({ applies }) => applies(measured))
    // A listed document the package no longer holds is read as nothing: 0 bytes.
    return found ? [{ document, bytes: measured.bytes ?? 0, problem: found.problem, message: `${document}: ${found.advice(measured)}` }] : []
  })
}
