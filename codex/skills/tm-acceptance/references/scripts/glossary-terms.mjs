#!/usr/bin/env node
// Reads a glossary term by term, for the mechanical side of the glossary bar
// (skills/domain-model/glossary-bar.md): which entries are candidates to leave and why, where the code
// and the text a user reads still say a word a term lists under Avoid, and how often each candidate
// word for one term is used. What it prints is a candidate: the owner confirms every exit.
// Usage: node glossary-terms.mjs check <glossary> [--root <dir>]
//        node glossary-terms.mjs drift <glossary> [--root <dir>]
//        node glossary-terms.mjs count "<candidate>" "<candidate>"... [--root <dir>]   (each prints JSON)
// No dependencies beyond the Node standard library.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { readTable, sectionUnder } from './markdown-table.mjs'

const TERMS_HEADING = '## Terms'
const ONE_LINE = 200
const NAMES_CODE = /`[^`]*(?:[_./()]|[a-z][A-Z])[^`]*`/
// A number standing alone: the digits of an id (`RF-012`), a version (`v2`) or a date are part of a name.
const CARRIES_A_NUMBER = /(?<![\w-])\d+(?:[.,]\d+)?(?![\w-])/
// Where neither the code nor the text a user reads lives: the flow's own documents, what a package
// manager installed, and what a build wrote.
const NOT_SEARCHED = new Set(['.git', '.scratch', 'docs', 'node_modules', 'vendor', 'dist', 'build', 'coverage', 'tmp', '.playwright-cli'])
const GLOSSARY_FILE = 'CONTEXT.md'
const LARGEST_SOURCE_FILE = 512 * 1024
const WORD_OF_AN_IDENTIFIER = /[A-Z]?[a-z]+|[A-Z]+(?![a-z])|\d+/g

const unquoted = (text) => text.replace(/`/g, '').trim()
const wordsOf = (text) => (text.match(WORD_OF_AN_IDENTIFIER) ?? []).map((word) => word.toLowerCase())

/** The rows of a glossary's Terms table. A glossary written before the Avoid column avoids nothing. */
export function readTerms({ root, glossary }) {
  const { rows } = readTable(sectionUnder(readFileSync(join(root, glossary), 'utf8'), TERMS_HEADING))
  return rows.map((row) => ({ term: row.Term, definition: row.Definition, avoid: (row.Avoid ?? '').split(',').map(unquoted).filter(Boolean) }))
}

const REASONS = [
  { reason: 'implementation detail', applies: ({ definition }) => NAMES_CODE.test(definition) },
  { reason: 'value', applies: ({ definition }) => CARRIES_A_NUMBER.test(definition.replace(/`[^`]*`/g, '')) },
  { reason: 'longer than a line', applies: ({ definition }) => definition.length > ONE_LINE },
]

function writtenTwice(terms) {
  const seen = new Set()
  return terms.filter(({ term }) => {
    const repeated = seen.has(term.toLowerCase())
    seen.add(term.toLowerCase())
    return repeated
  })
}

function avoidedByAnother(terms) {
  return terms.flatMap((entry) => {
    const avoider = terms.find((other) => other !== entry && other.avoid.some((word) => word.toLowerCase() === entry.term.toLowerCase()))
    return avoider ? [{ term: entry.term, reason: `avoided by ${avoider.term}` }] : []
  })
}

/** The entries that fail a mechanical test of the glossary bar, each with its reason, and the glossary's size. */
export function checkGlossary({ root, glossary }) {
  const terms = readTerms({ root, glossary })
  return {
    glossary,
    terms: terms.length,
    bytes: statSync(join(root, glossary)).size,
    candidates: [
      ...terms.flatMap((entry) => REASONS.filter(({ applies }) => applies(entry)).map(({ reason }) => ({ term: entry.term, reason }))),
      ...writtenTwice(terms).map(({ term }) => ({ term, reason: 'defined twice' })),
      ...avoidedByAnother(terms),
    ],
  }
}

function sourceFiles(root, folder = '') {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const path = folder ? `${folder}/${entry.name}` : entry.name
    if (entry.isDirectory()) return NOT_SEARCHED.has(entry.name) ? [] : sourceFiles(root, path)
    return entry.isFile() && entry.name !== GLOSSARY_FILE && statSync(join(root, path)).size <= LARGEST_SOURCE_FILE ? [path] : []
  })
}

// The last word may be in the plural; an identifier is read word by word, however it joins them.
function occurrencesIn(line, phrase) {
  const words = wordsOf(line)
  const last = phrase.length - 1
  const startsHere = (at) => phrase.every((word, index) => (index === last ? [word, `${word}s`, `${word}es`].includes(words[at + index]) : words[at + index] === word))
  return words.filter((_, at) => startsHere(at)).length
}

function usesOf({ root, files, phrase }) {
  return files.flatMap((file) => {
    const text = readFileSync(join(root, file), 'utf8')
    if (text.includes('\0')) return []
    const counts = text.split('\n').map((line) => occurrencesIn(line, phrase))
    const lines = counts.flatMap((count, index) => (count ? [index + 1] : []))
    return lines.length ? [{ file, lines, occurrences: counts.reduce((sum, count) => sum + count, 0) }] : []
  })
}

/** Where the code and the text a user reads say a word the glossary lists under Avoid. */
export function findDrift({ root, glossary }) {
  const files = sourceFiles(root)
  return readTerms({ root, glossary }).flatMap(({ term, avoid }) =>
    avoid.flatMap((word) => {
      const hits = usesOf({ root, files, phrase: wordsOf(word) }).map(({ file, lines }) => ({ file, lines }))
      return hits.length ? [{ avoid: word, use: term, hits }] : []
    }),
  )
}

/** How often each candidate word for one term is used, so the word the code already says is seen. */
export function countOccurrences({ root, candidates }) {
  const files = sourceFiles(root)
  return candidates.map((candidate) => {
    const uses = usesOf({ root, files, phrase: wordsOf(candidate) })
    return { candidate, occurrences: uses.reduce((sum, { occurrences }) => sum + occurrences, 0), files: uses.length }
  })
}

const MODES = {
  check: ({ root, words }) => checkGlossary({ root, glossary: words[0] }),
  drift: ({ root, words }) => findDrift({ root, glossary: words[0] }),
  count: ({ root, words }) => countOccurrences({ root, candidates: words }),
}

export const SUBCOMMANDS = Object.keys(MODES)

function parseArgs(argv) {
  const at = argv.indexOf('--root')
  const [mode, ...words] = argv.filter((arg, index) => !arg.startsWith('--') && (at === -1 || index !== at + 1))
  if (!MODES[mode] || words.length === 0) throw new Error('Usage: node glossary-terms.mjs check|drift <glossary> | count "<candidate>"... [--root <dir>]')
  return { mode, words, root: at === -1 ? process.cwd() : argv[at + 1] }
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    const args = parseArgs(process.argv.slice(2))
    console.log(JSON.stringify(MODES[args.mode](args), null, 2))
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
