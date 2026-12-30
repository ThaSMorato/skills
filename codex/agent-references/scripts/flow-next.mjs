// Says what comes next, from what `flow-state.mjs` read on disk: the tickets nothing blocks, where each
// one stopped and the command that takes it one stage further, with its arguments; the tickets that
// wait, and on what; the ones whose pull request body is written; the features owed a retro; and, for
// the documents, the first living one that is missing or not approved and every pair still dirty.
// The disk alone is read: whether a blocker's pull request merged is `blocker-state.mjs`, which asks the host. A stage closes by printing its command
// from here, so the owner does not ask which one it is or what it takes.
// Printed by `node flow-state.mjs next [<ticket>]`, which reads the disk and asks here.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { readFrontmatter } from './artifact-frontmatter.mjs'
import { classifyBlocker } from './blocker-state.mjs'
import { isFinished } from './progress-status.mjs'

const editedAfterItsVerdict = ({ validation }) => validation.stale === true
const ofItsFeature = (ticket) => ticket.feature
const ofItself = (ticket) => ticket.slug

// In the order a ticket goes through them: the first one it has not passed is where it stopped.
const STAGES = [
  // A set is validated whole, by its feature, before any of its tickets is designed. A ticket that has
  // its node map went through that gate already.
  { stopped_at: 'tickets-validate', reached: (ticket) => !ticket.design && !ticket.set_validation, command: 'tm-tickets-validate', takes: ofItsFeature },
  { stopped_at: 'tickets', reached: (ticket) => !ticket.design && ticket.set_validation.status !== 'clean', command: 'tm-tickets', takes: ofItsFeature },
  { stopped_at: 'design', reached: (ticket) => !ticket.design, command: 'tm-design' },
  { stopped_at: 'plan', reached: (ticket) => !ticket.plan, command: 'tm-plan' },
  { stopped_at: 'validate', reached: (ticket) => !ticket.validation || editedAfterItsVerdict(ticket), command: 'tm-plan-validate' },
  // A dirty verdict sends the plan back to its stage, which revises against the open findings.
  { stopped_at: 'plan', reached: (ticket) => ticket.validation.status !== 'clean', command: 'tm-plan' },
  { stopped_at: 'implement', reached: (ticket) => !isFinished(ticket), command: 'tm-implement' },
  { stopped_at: 'review', reached: (ticket) => !ticket.review, command: 'tm-review' },
  { stopped_at: 'acceptance', reached: (ticket) => !ticket.acceptance, command: 'tm-acceptance' },
  { stopped_at: 'pr', reached: (ticket) => !ticket.pr, command: 'tm-pr' },
]

// In the order the documents derive from each other.
export const LIVING_DOCUMENTS = [
  { artifact: 'docs/product/prd.md', command: 'tm-prd' },
  { artifact: 'docs/architecture/hld.md', command: 'tm-hld' },
  { artifact: 'docs/architecture/components.md', command: 'tm-components' },
  { artifact: 'docs/features/README.md', command: 'tm-decompose' },
  { artifact: 'docs/architecture/boundaries.md', command: 'tm-boundaries' },
]
const VALIDATES_A_PAIR = 'tm-doc-validate'
// The stage that writes each target of a pair: run again, it revises against the dirty verdict. A stage
// that works per feature (`tm-fdd`) takes the feature the verdict file names.
const WRITER_OF = { prd: 'tm-prd', hld: 'tm-hld', components: 'tm-components', features: 'tm-decompose', fdd: 'tm-fdd', criteria: 'tm-fdd' }
const RETRO = 'tm-retro'

/** Every command this module can print: the plugin holds a command file for each. */
export const PRINTED_COMMANDS = [...new Set([...[...STAGES, ...LIVING_DOCUMENTS].map(({ command }) => command), ...Object.values(WRITER_OF), VALIDATES_A_PAIR, RETRO])]
const VALIDATIONS = 'docs/validation'
const PAIR = /^(\S+)\s*(?:\u2192|->)\s*(\S+)$/

const stateOfBlocker = (ticket) => classifyBlocker({ ticketStatus: ticket.status ?? undefined, progressStatus: ticket.progress?.status })
const isDone = (ticket) => stateOfBlocker(ticket).state === 'done'

// A ticket past every stage has its pull request body written: opening and merging it are the owner's.
const stageOf = (ticket) => STAGES.find(({ reached }) => reached(ticket))

function stepOf(ticket) {
  const { stopped_at, command, takes = ofItself } = stageOf(ticket)
  return { stopped_at, command: `/${command} ${takes(ticket)}` }
}

function unresolvedBlockers(ticket, siblings) {
  return ticket.blocked_by.flatMap((number) => {
    const blocker = siblings.find((sibling) => sibling.slug.startsWith(`${number}-`))
    if (!blocker) return [{ ticket: number, state: 'no ticket file' }]
    const { state, resolved } = stateOfBlocker(blocker)
    return resolved ? [] : [{ ticket: blocker.slug, state }]
  })
}

/** The frontier with each ticket's next command, the tickets that wait, and the features owed a retro. */
export function nextSteps(state, { only } = {}) {
  const open = state.features.flatMap(({ tickets, tickets_validation }) =>
    tickets
      .filter((ticket) => !isDone(ticket) && (!only || ticket.slug === only))
      .map((ticket) => ({ ticket: { ...ticket, set_validation: tickets_validation }, waits_on: unresolvedBlockers(ticket, tickets) })),
  )
  const named = ({ feature, slug, title }) => ({ feature, ticket: slug, title })
  const unblocked = open.filter(({ waits_on }) => waits_on.length === 0).map(({ ticket }) => ticket)
  return {
    frontier: unblocked.filter(stageOf).map((ticket) => ({ ...named(ticket), ...stepOf(ticket) })),
    waiting: open.filter(({ waits_on }) => waits_on.length > 0).map(({ ticket, waits_on }) => ({ ...named(ticket), waits_on })),
    awaiting_merge: unblocked.filter((ticket) => !stageOf(ticket)).map(named),
    retros: state.features.filter((feature) => feature.state === 'awaiting-retro').map(({ feature }) => ({ feature, command: `/${RETRO} ${feature}` })),
  }
}

function frontmatterAt(path) {
  return existsSync(path) ? readFrontmatter(readFileSync(path, 'utf8')) ?? {} : undefined
}

// A pair with a target set (one FDD per feature) has a verdict file per member: one command covers them all.
function dirtyValidations(root) {
  const folder = join(root, VALIDATIONS)
  if (!existsSync(folder)) return []
  const dirtyByPair = new Map()
  for (const name of readdirSync(folder).filter((file) => file.endsWith('.md')).sort()) {
    const fields = frontmatterAt(join(folder, name))
    const pair = String(fields.pair ?? '').match(PAIR)
    if (fields.status !== 'dirty' || !pair) continue
    const [, source, target] = pair
    const listed = dirtyByPair.get(`${source} ${target}`) ?? { command: `/${VALIDATES_A_PAIR} ${source} ${target}`, revised_by: WRITER_OF[target] ? `/${WRITER_OF[target]}` : null, files: [] }
    dirtyByPair.set(`${source} ${target}`, { ...listed, files: [...listed.files, `${VALIDATIONS}/${name}`] })
  }
  return [...dirtyByPair.values()]
}

/** The first living document that is missing or not approved, and the validations still dirty. */
export function documentSteps({ root }) {
  const documents = LIVING_DOCUMENTS.map(({ artifact, command }) => ({ artifact, command, state: frontmatterAt(join(root, artifact))?.status ?? (existsSync(join(root, artifact)) ? 'no status' : 'missing') }))
  // Small work legitimately has no living document: with none on disk, the document phase never started.
  const started = documents.some(({ state }) => state !== 'missing')
  const waiting = started ? documents.find(({ state }) => state !== 'approved') : undefined
  return {
    next: waiting ? { artifact: waiting.artifact, state: waiting.state, command: waiting.state === 'missing' ? `/${waiting.command}` : null } : null,
    dirty_validations: dirtyValidations(root),
  }
}
