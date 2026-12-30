#!/usr/bin/env node
// Says where a decision is written, before anyone rewrites it: the sections of every text file under
// `docs/` (the living documents and their parts, the features, the accepted ADRs), of the glossaries and
// of an open effort's scope, cut and criteria that name it, the open tickets, node maps and plans that
// cite it, and the finished tickets that already shipped it. What it does not search (a picture, the
// record of a run, an ADR that no longer binds) it lists by reason, with the count: the radius is the cost of a change, and a file left out in silence is a cost nobody saw. From that it gives the route: the stages that own
// those places, with their arguments, in the order the documents derive from each other, and no other
// stage. The search is by the terms given: what it finds is a candidate, and a reader decides whether
// the text becomes false.
// Usage: node change-radius.mjs --term "<words or id>" [--term ...] [--root <dir>]   (prints JSON)
// No dependencies beyond the Node standard library.

import { closeSync, existsSync, lstatSync, openSync, readdirSync, readFileSync, readSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { readFrontmatter } from './artifact-frontmatter.mjs'
import { classifyBlocker, readTicketStatus } from './blocker-state.mjs'
import { LIVING_DOCUMENTS } from './flow-next.mjs'
import { glossariesFor } from './glossary.mjs'
import { isFinished } from './progress-status.mjs'
import { documentParts, PARTS_WITH_NO_HEADING } from './validated-state.mjs'

const DOCS = 'docs'
const EFFORTS = '.scratch'
const FEATURES = 'docs/features'
const ADRS = 'docs/adr'
// What a run left behind: it says what held when it ran, and no change of decision rewrites it.
const RECORDS_OF_A_RUN = ['docs/validation', 'docs/retro', 'docs/meta-retro', 'docs/research', 'docs/analysis', 'docs/flow-reports']
const RECORD_OF_A_RUN = 'a record of a run, which says what held when it ran'
// The same kind of file inside an effort: a verdict, a review, what an SI did, what a session found.
const RECORD_FOLDERS_OF_AN_EFFORT = ['reviews', 'acceptance', 'research', 'retro', 'changes', 'diagnoses', 'walkthroughs', 'trim', 'tidy']
const RECORD_FILE_OF_AN_EFFORT = /\/(validation|tickets-validation|progress)\.md$|\.run-\d+\./
// Where a stage keeps one folder per ticket, and the stage.
const STAGE_OF_A_TICKET_FOLDER = { design: 'tm-design', plans: 'tm-plan' }
const OTHER_FOLDERS_THE_FLOW_WRITES = ['criteria', 'issues', 'prototype']
// The folder of an effort also holds what no stage wrote: a worktree, a build, installed dependencies.
// Such a folder is named and never opened, so one effort cannot cost a walk over a whole checkout.
const NOT_WALKED = 'a folder no stage of the flow writes, which is not opened'
const NEVER_WALKED = (name) => name === 'node_modules' || name.startsWith('.')
const FOLDER = /\/$/
const TRIAGE = 'tm-adr-propose'
const SCOPE_STAGE = 'tm-prd'
const BOUNDARIES_STAGE = 'tm-boundaries'
// Printed as `"command": null`: what the output says of a glossary and of a file no stage writes.
const NO_STAGE = null
const FEATURE_STAGE = 'tm-fdd'
const DECOMPOSE = 'tm-decompose'
// The order the documents derive from each other: the features are written before the boundaries.
const DERIVED_IN_ORDER = [...LIVING_DOCUMENTS.map(({ command }) => command).flatMap((command) => (command === BOUNDARIES_STAGE ? [FEATURE_STAGE, command] : [command])), TRIAGE]
const BYTES_THAT_TELL_TEXT = 8000
const PATHS_LISTED_PER_REASON = 10
const MARKDOWN = /\.(md|markdown)$/i
const WHOLE_FILE = '(whole file)'
const BINDING_STATUS = 'accepted'
// What one effort wrote for itself, beside the living documents, and the stage that wrote it.
const DOCUMENTS_OF_AN_EFFORT = [
  { pathsIn: (root, effort) => [`.scratch/${effort}/scope.md`], commandOf: () => `/${SCOPE_STAGE}` },
  { pathsIn: (root, effort) => [`.scratch/${effort}/decomposition.md`], commandOf: () => `/${DECOMPOSE}` },
  { pathsIn: (root, effort) => markdownIn(root, `.scratch/${effort}/criteria`).map((name) => `.scratch/${effort}/criteria/${name}`), commandOf: (path) => `/${FEATURE_STAGE} ${path.replace(/^.*\/|\.md$/g, '')}` },
]
const ARTIFACTS_OF_A_TICKET = [
  { kind: 'ticket', pathOf: ({ feature, slug }) => `.scratch/${feature}/issues/${slug}.md`, commandOf: ({ feature }) => `/tm-tickets ${feature}` },
  { kind: 'design', pathOf: ({ feature, slug }) => `.scratch/${feature}/design/${slug}.md`, commandOf: ({ slug }) => `/tm-design ${slug}` },
  { kind: 'plan', pathOf: ({ feature, slug }) => `.scratch/${feature}/plans/${slug}/plan.md`, commandOf: ({ slug }) => `/tm-plan ${slug}` },
]

const escaped = (term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// A term starts at a word's start, and the mark of an emphasis is no part of a word (`_grouped card_`).
// An id ends where it ends (`RF-004` is not `RF-0041`); a word may go on into its inflection (`grouped
// card` finds `grouped cards`). Its words may stand on two lines: prose is wrapped where its editor chose.
const patternOf = (term) => new RegExp(`(?<![\\p{L}\\p{N}-])${term.trim().split(/\s+/).map(escaped).join('\\s+')}${/\d$/.test(term) ? '(?!\\d)' : ''}`, 'giu')

const entriesIn = (root, folder) => (existsSync(join(root, folder)) ? readdirSync(join(root, folder), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)) : [])
// A folder or a link that is named like a document is none: it is met again, and said, where the folder is walked.
const markdownIn = (root, folder) => entriesIn(root, folder).filter((entry) => entry.isFile() && entry.name.endsWith('.md')).map(({ name }) => name)
const foldersIn = (root, folder) => entriesIn(root, folder).filter((entry) => entry.isDirectory()).map(({ name }) => name)
const isFile = (root, path) => existsSync(join(root, path)) && lstatSync(join(root, path)).isFile()
// A file written on another machine may end its lines in CRLF and capitalize a key.
const frontmatterOf = (text) => readFrontmatter(text.replace(/\r\n/g, '\n')) ?? {}
const statusOf = (text) => String(Object.entries(frontmatterOf(text)).find(([field]) => field.toLowerCase() === 'status')?.[1] ?? 'none')

// Every file under the folder, down to a number of folders. A folder past that depth, of dependencies
// or hidden comes back as itself, with a `/` at its end: named, not opened.
function filesUnder(root, folder, foldersDeep = Infinity) {
  return entriesIn(root, folder).flatMap((entry) => {
    const path = `${folder}/${entry.name}`
    if (!entry.isDirectory()) return [path]
    return foldersDeep === 0 || NEVER_WALKED(entry.name) ? [`${path}/`] : filesUnder(root, path, foldersDeep - 1)
  })
}

const A_LINK = 'a link, which is not followed'
const CANNOT_BE_OPENED = ['EACCES', 'EPERM']

// What stands at a path, read or named with why it is not. A link may lead out of the project or back
// into it, and a pipe or a device never ends: only a plain file is opened. One this user may not open
// is named like the rest, and the search goes on.
function candidateAt(root, path) {
  if (FOLDER.test(path)) return { path, leftOutFor: NOT_WALKED }
  const kind = lstatSync(join(root, path))
  if (kind.isSymbolicLink()) return { path, leftOutFor: A_LINK }
  if (!kind.isFile()) return { path, leftOutFor: 'not a file to read (a pipe, a socket or a device)' }
  try {
    if (!isText(join(root, path))) return { path, leftOutFor: 'not a text file' }
    return { path, text: readFileSync(join(root, path), 'utf8') }
  } catch (error) {
    if (!CANNOT_BE_OPENED.includes(error.code)) throw error
    return { path, leftOutFor: 'a file this user may not open' }
  }
}

// Markdown is cut by its headings. Any other text (a contract in YAML, a diagram) is one part.
const partsOf = ({ path, text }) => (MARKDOWN.test(path) ? documentParts(text) : [{ heading: WHOLE_FILE, firstLine: 1, lines: text.split('\n') }])
const NO_HEADING_OF_THE_AUTHOR = [WHOLE_FILE, ...PARTS_WITH_NO_HEADING]

// Which of the lines a place in their joined text falls on. The ends are counted once: a term the
// documents use on every other line is looked up thousands of times.
function lineAt(lines) {
  const ends = []
  lines.reduce((start, line) => ends.push(start + line.length) && start + line.length + 1, 0)
  return (place) => ends.findIndex((end) => place <= end)
}

// The lines of a part where a term starts, its heading among them: a section may name the decision
// in its title alone.
function hitsIn({ heading, firstLine, lines }, patterns) {
  const text = lines.join('\n')
  const lineOf = lineAt(lines)
  const starts = patterns.flatMap((pattern) => [...text.matchAll(pattern)].map(({ index }) => lineOf(index)))
  const inTheBody = [...new Set(starts)].sort((one, other) => one - other).map((index) => ({ line: firstLine + index, text: lines[index].trim() }))
  const titled = !NO_HEADING_OF_THE_AUTHOR.includes(heading) && patterns.some((pattern) => heading.search(pattern) !== -1)
  return titled ? [{ line: firstLine - 1, text: heading }, ...inTheBody] : inTheBody
}

function sectionsNaming(document, patterns) {
  return partsOf(document).flatMap((part) => {
    const hits = hitsIn(part, patterns)
    return hits.length ? [{ heading: part.heading, hits }] : []
  })
}

// The stage that owns a file under `docs/`: the living document it is or is a part of, the feature it
// sits under, the ADR triage, or the document that opens its folder. A file no stage writes has none.
function stageOfDocument(path) {
  const itself = LIVING_DOCUMENTS.find(({ artifact }) => path === artifact || path.startsWith(`${artifact.replace(MARKDOWN, '')}/`))
  if (itself) return `/${itself.command}`
  const feature = path.match(new RegExp(`^${FEATURES}/([^/]+)/`))?.[1]
  if (feature) return `/${FEATURE_STAGE} ${feature}`
  if (path.startsWith(`${ADRS}/`)) return `/${TRIAGE}`
  const opensTheFolder = LIVING_DOCUMENTS.find(({ artifact }) => path.startsWith(`${dirname(artifact)}/`))
  return opensTheFolder ? `/${opensTheFolder.command}` : NO_STAGE
}

// A picture or an archive holds a zero byte early; text does not, whatever its name ends with.
function isText(file) {
  const start = Buffer.alloc(BYTES_THAT_TELL_TEXT)
  const descriptor = openSync(file, 'r')
  try {
    return !start.subarray(0, readSync(descriptor, start)).includes(0)
  } finally {
    closeSync(descriptor)
  }
}

// Why a text file under `docs/` is not a place to look for a decision, or nothing when it is one.
function reasonToSkip({ path, text }) {
  if (RECORDS_OF_A_RUN.some((folder) => path.startsWith(`${folder}/`))) return RECORD_OF_A_RUN
  if (!path.startsWith(`${ADRS}/`)) return undefined
  const status = statusOf(text)
  return status.toLowerCase() === BINDING_STATUS ? undefined : `an ADR with status ${status} binds nothing`
}

function documentUnderDocs(root, path) {
  const candidate = candidateAt(root, path)
  if (candidate.leftOutFor) return candidate
  return { ...candidate, command: stageOfDocument(path), leftOutFor: reasonToSkip(candidate) }
}

const documentsUnderDocs = (root, glossaries) => filesUnder(root, DOCS).filter((path) => !glossaries.includes(path)).map((path) => documentUnderDocs(root, path))

// One entry per reason: a folder of screenshots is one line, with how many they are.
function groupedByReason(candidates) {
  const reasons = [...new Set(candidates.map(({ leftOutFor }) => leftOutFor))]
  return reasons.map((why) => {
    const paths = candidates.filter(({ leftOutFor }) => leftOutFor === why).map(({ path }) => path)
    return { why, count: paths.length, paths: paths.slice(0, PATHS_LISTED_PER_REASON) }
  })
}

function documentsOfEffort({ root, effort, tickets }) {
  const written = DOCUMENTS_OF_AN_EFFORT.flatMap(({ pathsIn, commandOf }) => pathsIn(root, effort).map((path) => ({ path, command: commandOf(path) })))
    .filter(({ path }) => isFile(root, path))
    .map((document) => ({ ...candidateAt(root, document.path), command: document.command }))
  const ofItsTickets = tickets.filter(({ feature }) => feature === effort).flatMap((ticket) => ARTIFACTS_OF_A_TICKET.map(({ pathOf }) => pathOf(ticket)))
  return [...written, ...restOfEffort({ root, effort, tickets, named: new Set([...written.map(({ path }) => path), ...ofItsTickets]) })]
}

// Every entry of `.scratch`: an effort is read as one, a link to one is named, and a file left beside
// the efforts is searched with no stage to send it to.
function documentsOfEfforts(root, tickets) {
  const shippedWhole = (effort) => tickets.some(({ feature }) => feature === effort) && tickets.filter(({ feature }) => feature === effort).every(({ shipped }) => shipped)
  return entriesIn(root, EFFORTS).flatMap((entry) => {
    const path = `${EFFORTS}/${entry.name}`
    if (!entry.isDirectory()) return [{ ...candidateAt(root, path), command: NO_STAGE }]
    if (shippedWhole(entry.name)) return [{ path: `${path}/`, leftOutFor: 'its effort has shipped every ticket' }]
    return documentsOfEffort({ root, effort: entry.name, tickets })
  })
}

// `/tm-fdd feed` is the stage `tm-fdd`: the route orders by the stage, whatever its argument.
const stageNamedIn = (command) => command?.slice(1).split(' ')[0]

// A file of an effort no list names: a record of a run is skipped, the rest is searched.
function unnamedFile({ root, path, command }) {
  if (RECORD_FILE_OF_AN_EFFORT.test(path)) return { path, leftOutFor: RECORD_OF_A_RUN }
  return { ...candidateAt(root, path), command }
}

// The folder a stage keeps for one ticket: its own files, and nothing below them.
function ticketFolder({ root, path, stage, effort }) {
  const slug = path.split('/').at(-1)
  if (effort.shipped(slug)) return [{ path: `${path}/`, leftOutFor: 'its ticket has shipped' }]
  return filesUnder(root, path, 0).filter((file) => !effort.named.has(file)).map((file) => unnamedFile({ root, path: file, command: `/${stage} ${slug}` }))
}

// Whatever else an effort holds, one entry of its folder at a time. A file in the folder of a ticket is
// that ticket's, a record of a run is skipped, a folder the flow does not write is named, and the rest
// is searched with no stage to send it to: shown is better than left out.
function restOfEffort({ root, effort, tickets, named }) {
  const shipped = (slug) => tickets.some((ticket) => ticket.feature === effort && ticket.slug === slug && ticket.shipped)
  const unnamed = (paths) => paths.filter((path) => !named.has(path)).map((path) => unnamedFile({ root, path, command: NO_STAGE }))
  return filesUnder(root, `.scratch/${effort}`, 0).flatMap((entry) => {
    const name = entry.split('/').filter(Boolean).at(-1)
    const path = entry.replace(FOLDER, '')
    if (!FOLDER.test(entry)) return unnamed([entry])
    if (RECORD_FOLDERS_OF_AN_EFFORT.includes(name)) return [{ path: entry, leftOutFor: RECORD_OF_A_RUN }]
    if (OTHER_FOLDERS_THE_FLOW_WRITES.includes(name)) return unnamed(filesUnder(root, path, 1))
    if (!Object.hasOwn(STAGE_OF_A_TICKET_FOLDER, name)) return [{ path: entry, leftOutFor: NOT_WALKED }]
    return filesUnder(root, path, 0).flatMap((inside) =>
      FOLDER.test(inside) ? ticketFolder({ root, path: inside.replace(FOLDER, ''), stage: STAGE_OF_A_TICKET_FOLDER[name], effort: { shipped, named } }) : unnamed([inside]),
    )
  })
}

const placeInTheRoute = ({ command }) => {
  const place = DERIVED_IN_ORDER.indexOf(stageNamedIn(command))
  return place === -1 ? DERIVED_IN_ORDER.length : place
}

// Every candidate document, in the order its stage comes in the route; the ones not searched carry why.
function documentsToSearch(root, tickets) {
  const glossaries = glossariesFor({ root }).glossaries.filter((path) => existsSync(join(root, path)))
  const terms = glossaries.map((path) => ({ path, command: NO_STAGE, text: readFileSync(join(root, path), 'utf8') }))
  return [...documentsUnderDocs(root, glossaries), ...documentsOfEfforts(root, tickets), ...terms].sort((a, b) => placeInTheRoute(a) - placeInTheRoute(b))
}

function ticketsOf(root) {
  return foldersIn(root, '.scratch').flatMap((feature) =>
    markdownIn(root, `.scratch/${feature}/issues`).map((name) => {
      const slug = name.replace(/\.md$/, '')
      const progressPath = join(root, '.scratch', feature, 'plans', slug, 'progress.md')
      const progress = existsSync(progressPath) ? frontmatterOf(readFileSync(progressPath, 'utf8')) : undefined
      const ticketStatus = readTicketStatus(readFileSync(join(root, '.scratch', feature, 'issues', name), 'utf8'))
      return { feature, slug, shipped: isFinished({ progress }) || classifyBlocker({ ticketStatus }).resolved }
    }),
  )
}

function artifactsNaming({ root, ticket, patterns }) {
  return ARTIFACTS_OF_A_TICKET.flatMap(({ kind, pathOf, commandOf }) => {
    const path = pathOf(ticket)
    if (!isFile(root, path)) return []
    const sections = sectionsNaming({ path, text: readFileSync(join(root, path), 'utf8') }, patterns)
    return [{ kind, path, command: commandOf(ticket), sections }]
  })
}

function whyNothing(candidates) {
  if (candidates.length === 0) return 'no document in docs/ and no effort in .scratch/'
  const reasons = groupedByReason(candidates).map(({ why }) => why)
  return `${candidates.length} ${candidates.length === 1 ? 'file was' : 'files were'} left out (${reasons.join('; ')})`
}

/** Where the decision the terms name is written, and the stages that own those places. */
export function changeRadius({ root, terms }) {
  if (!terms?.length) throw new Error('A radius needs at least one term to look for: the words or the id the documents use for the decision.')
  const patterns = terms.map(patternOf)
  const tickets = ticketsOf(root)
  const candidates = documentsToSearch(root, tickets)
  const searchedDocuments = candidates.filter(({ leftOutFor }) => !leftOutFor).map(({ path, command, text }) => ({ path, command, sections: sectionsNaming({ path, text }, patterns) }))
  const searchedTickets = tickets.map((ticket) => ({ ...ticket, artifacts: artifactsNaming({ root, ticket, patterns }) }))
  const searched = searchedDocuments.length + searchedTickets.reduce((count, { artifacts }) => count + artifacts.length, 0)
  if (searched === 0) throw new Error(`There is nothing to search under ${root}: ${whyNothing(candidates)}. Pass the project's root with --root.`)
  const naming = searchedTickets.map((ticket) => ({ ...ticket, artifacts: ticket.artifacts.filter(({ sections }) => sections.length) })).filter(({ artifacts }) => artifacts.length)
  const documents = searchedDocuments.filter(({ sections }) => sections.length)
  const work = naming.filter(({ shipped }) => !shipped)
  return {
    terms,
    documents,
    work: work.map(({ feature, slug, artifacts }) => ({ feature, ticket: slug, artifacts: artifacts.map(({ kind, path, sections }) => ({ kind, path, sections })) })),
    shipped: naming.filter(({ shipped }) => shipped).map(({ feature, slug }) => ({ feature, ticket: slug })),
    route: [...new Set([...documents.map(({ command }) => command), ...work.flatMap(({ artifacts }) => artifacts.map(({ command }) => command))].filter(Boolean))],
    searched,
    skipped: groupedByReason(candidates.filter(({ leftOutFor }) => leftOutFor)),
  }
}

function parseArgs(argv) {
  const valuesAfter = (flag) => argv.flatMap((arg, index) => (arg === flag && argv[index + 1] ? [argv[index + 1]] : []))
  return { root: valuesAfter('--root')[0] ?? process.cwd(), terms: valuesAfter('--term') }
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    console.log(JSON.stringify(changeRadius(parseArgs(process.argv.slice(2))), null, 2))
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
