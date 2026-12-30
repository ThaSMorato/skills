#!/usr/bin/env node
// Says where a decision is written, before anyone rewrites it: the sections of the living documents,
// the accepted ADRs and the glossaries that name it, the open tickets, node maps and plans that cite it,
// and the finished tickets that already shipped it. From that it gives the route: the stages that own
// those places, with their arguments, in the order the documents derive from each other, and no other
// stage. The search is by the terms given: what it finds is a candidate, and a reader decides whether
// the text becomes false.
// Usage: node change-radius.mjs --term "<words or id>" [--term ...] [--root <dir>]   (prints JSON)
// No dependencies beyond the Node standard library.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { readFrontmatter } from './artifact-frontmatter.mjs'
import { classifyBlocker, readTicketStatus } from './blocker-state.mjs'
import { LIVING_DOCUMENTS } from './flow-next.mjs'
import { glossariesFor } from './glossary.mjs'
import { isFinished } from './progress-status.mjs'
import { documentParts } from './validated-state.mjs'

const FEATURES = 'docs/features'
const ADRS = 'docs/adr'
const TRIAGE = 'tm-adr-propose'
const WRITTEN_AFTER_THE_FEATURES = 'tm-boundaries'
const ARTIFACTS_OF_A_TICKET = [
  { kind: 'ticket', pathOf: ({ feature, slug }) => `.scratch/${feature}/issues/${slug}.md`, commandOf: ({ feature }) => `/tm-tickets ${feature}` },
  { kind: 'design', pathOf: ({ feature, slug }) => `.scratch/${feature}/design/${slug}.md`, commandOf: ({ slug }) => `/tm-design ${slug}` },
  { kind: 'plan', pathOf: ({ feature, slug }) => `.scratch/${feature}/plans/${slug}/plan.md`, commandOf: ({ slug }) => `/tm-plan ${slug}` },
]

const escaped = (term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// A term starts at a word's start. An id ends where it ends (`RF-004` is not `RF-0041`); a word may go
// on into its inflection (`grouped card` finds `grouped cards`).
const patternOf = (term) => new RegExp(`(?<![\\w-])${escaped(term)}${/\d$/.test(term) ? '(?!\\d)' : ''}`, 'i')

const markdownIn = (root, folder) => (existsSync(join(root, folder)) ? readdirSync(join(root, folder)).filter((name) => name.endsWith('.md')).sort() : [])
const foldersIn = (root, folder) => (existsSync(join(root, folder)) ? readdirSync(join(root, folder), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort() : [])
const frontmatterOf = (text) => readFrontmatter(text) ?? {}

function sectionsNaming(text, patterns) {
  return documentParts(text).flatMap(({ heading, firstLine, lines }) => {
    const hits = lines.flatMap((line, index) => (patterns.some((pattern) => pattern.test(line)) ? [{ line: firstLine + index, text: line.trim() }] : []))
    return hits.length ? [{ heading, hits }] : []
  })
}

function documentsToSearch(root) {
  const living = LIVING_DOCUMENTS.map(({ artifact, command }) => ({ path: artifact, command: `/${command}` }))
  const featureDocuments = foldersIn(root, FEATURES).flatMap((feature) => markdownIn(root, `${FEATURES}/${feature}`).map((name) => ({ path: `${FEATURES}/${feature}/${name}`, command: `/tm-fdd ${feature}` })))
  const adrs = markdownIn(root, ADRS).map((name) => ({ path: `${ADRS}/${name}`, command: `/${TRIAGE}`, binds: ({ status }) => status === 'accepted' }))
  const glossaries = glossariesFor({ root }).glossaries.map((path) => ({ path, command: null }))
  const afterTheFeatures = living.filter(({ command }) => command === `/${WRITTEN_AFTER_THE_FEATURES}`)
  return [...living.filter((document) => !afterTheFeatures.includes(document)), ...featureDocuments, ...afterTheFeatures, ...adrs, ...glossaries].filter(({ path }) => existsSync(join(root, path)))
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
    if (!existsSync(join(root, path))) return []
    const sections = sectionsNaming(readFileSync(join(root, path), 'utf8'), patterns)
    return [{ kind, path, command: commandOf(ticket), sections }]
  })
}

/** Where the decision the terms name is written, and the stages that own those places. */
export function changeRadius({ root, terms }) {
  if (!terms?.length) throw new Error('A radius needs at least one term to look for: the words or the id the documents use for the decision.')
  const patterns = terms.map(patternOf)
  const searchedDocuments = documentsToSearch(root).flatMap(({ path, command, binds = () => true }) => {
    const text = readFileSync(join(root, path), 'utf8')
    return binds(frontmatterOf(text)) ? [{ path, command, sections: sectionsNaming(text, patterns) }] : []
  })
  const searchedTickets = ticketsOf(root).map((ticket) => ({ ...ticket, artifacts: artifactsNaming({ root, ticket, patterns }) }))
  const naming = searchedTickets.map((ticket) => ({ ...ticket, artifacts: ticket.artifacts.filter(({ sections }) => sections.length) })).filter(({ artifacts }) => artifacts.length)
  const documents = searchedDocuments.filter(({ sections }) => sections.length)
  const work = naming.filter(({ shipped }) => !shipped)
  return {
    terms,
    documents,
    work: work.map(({ feature, slug, artifacts }) => ({ feature, ticket: slug, artifacts: artifacts.map(({ kind, path, sections }) => ({ kind, path, sections })) })),
    shipped: naming.filter(({ shipped }) => shipped).map(({ feature, slug }) => ({ feature, ticket: slug })),
    route: [...new Set([...documents.map(({ command }) => command), ...work.flatMap(({ artifacts }) => artifacts.map(({ command }) => command))].filter(Boolean))],
    searched: searchedDocuments.length + searchedTickets.reduce((count, { artifacts }) => count + artifacts.length, 0),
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
