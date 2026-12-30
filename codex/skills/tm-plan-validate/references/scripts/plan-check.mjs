#!/usr/bin/env node
// What a script can see in a plan before a validator spends a round on it: a request that moved after
// the tickets were cut, a deliverable naming a script, a file or a runner the repository does not have, an SI that edits
// its own ticket, a criterion the plan does not account for, a dependency that does not exist or
// closes a cycle, a ticket or a node map that is not on disk. Each finding carries the prefix /tm-plan-validate files it under. What takes
// judgement (whether a slice is the right size, whether a rule is broken) is not looked at here.
// Usage: node plan-check.mjs <plan.md>   (run from the repository root; prints JSON)
// No dependencies beyond the Node standard library.

import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const FRONTMATTER = /^---\n([\s\S]*?)\n---\n/
// An amendment adds an SI between two others without renumbering them: `SI-2a`.
const SI_ID = /SI-\d+[a-z]?/g
const CRITERION_RANGE = /AC-(\d+)\s*(?:to|through|\u2013|\u2014|-|\.\.)\s*AC-(\d+)/g
const SI_BLOCK = /^### (SI-\d+[a-z]?)[^\n]*\n([\s\S]*?)(?=^###? |(?![\s\S]))/gm
const DELIVERABLES = /^## Deliverables\n([\s\S]*?)(?=^## |(?![\s\S]))/m
const AC_COVERAGE = /^## AC coverage\n([\s\S]*?)(?=^## |(?![\s\S]))/m
// The list ends where its reason starts: "SI-1 (one commit for SI-2 to SI-4)" depends on SI-1 alone.
const REASON_STARTS = /[(.;:]/
const DELIVERABLE_COMMAND = /^- \[[ xX]\] [^`\n]*`([^`\n]+)`/gm
const TICKET_CRITERION = /^- \[[ xX]\] \*\*(AC-\d+)\*\*/gm
const NO_FILE = ''
const ENTERS_A_FOLDER = /^cd (\S+) && (.+)$/
const PACKAGE_MANAGERS = ['npm', 'pnpm', 'yarn', 'bun']
// npm runs only the manifest's scripts; the others also run a binary of an installed package.
const RUNS_SCRIPTS_ONLY = 'npm'
const MANAGER_COMMANDS = new Set(['install', 'i', 'ci', 'exec', 'dlx', 'x', 'add', 'remove', 'audit', 'why', 'update', 'dedupe', 'outdated'])
const DOERS = /^(?:owner|agent)\b/
// A runner whose project is told by a manifest at the root of the folder it runs in.
const MANIFEST_OF_RUNNER = { bundle: 'Gemfile', rake: 'Rakefile', go: 'go.mod', cargo: 'Cargo.toml', mix: 'mix.exs', mvn: 'pom.xml', composer: 'composer.json', poetry: 'pyproject.toml' }
const SETS_A_VARIABLE = /^[A-Za-z_][A-Za-z0-9_]*=\S*$/
const OUTSIDE_THE_REPOSITORY = /^[/~$]/
// A path is something to run when it is written as one, or sits where a project keeps what it runs:
// `src/export/exporter.ts` and `text/csv` are what a deliverable talks about.
const WRITTEN_TO_RUN = /^(\.{1,2}|bin|scripts?|tools)\//
// A module may sit in a subfolder the command points at by a flag (`mvn -f backend/pom.xml`).
const FOLDERS_DEEP_A_MANIFEST_IS_SOUGHT = 3
const NEVER_THE_PROJECTS_OWN = ['node_modules', 'vendor']
// The project's own statement of the commands it runs: `/tm-guidelines` writes them from its manifests.
const ROUTER = 'docs/guidelines.md'

const frontmatterField = (text, name) => text.match(FRONTMATTER)?.[1].match(new RegExp(`^${name}:\\s*(.+?)\\s*$`, 'm'))?.[1]
const siField = (block, name) => block.match(new RegExp(`^- \\*\\*${name}:\\*\\*([\\s\\S]*?)(?=^- \\*\\*|(?![\\s\\S]))`, 'm'))?.[1].trim() ?? ''
const idsIn = (text, pattern) => [...new Set(text.match(pattern) ?? [])]
const firstCellOf = (row) => row.split('|')[1] ?? ''

// "AC-1 to AC-3" names the three of them.
function criteriaIn(text) {
  const inRanges = [...text.matchAll(CRITERION_RANGE)].flatMap(([, first, last]) => Array.from({ length: last - first + 1 }, (_, offset) => `AC-${Number(first) + offset}`))
  return [...new Set([...inRanges, ...idsIn(text, /AC-\d+/g)])]
}
const readIfThere = (root, path = NO_FILE) => (path !== NO_FILE && existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : '')
const finding = (prefix, code, where, message) => ({ prefix, code, where, message })

function readPlan({ root, planPath }) {
  const text = readFileSync(join(root, planPath), 'utf8')
  return {
    root,
    ticket: frontmatterField(text, 'ticket'),
    design: frontmatterField(text, 'design'),
    planned: Number(frontmatterField(text, 'sis_planned')),
    trace: join(dirname(planPath), '..', '..', 'request-trace.md'),
    covered: (text.match(AC_COVERAGE)?.[1] ?? '').split('\n').flatMap((row) => criteriaIn(firstCellOf(row))),
    commands: [...(text.match(DELIVERABLES)?.[1] ?? '').matchAll(DELIVERABLE_COMMAND)].map(([, command]) => command.trim()),
    sis: [...text.matchAll(SI_BLOCK)].map(([, id, block]) => ({
      id,
      actions: siField(block, 'Technical actions'),
      dependencies: idsIn(siField(block, 'Dependencies').split(REASON_STARTS)[0], SI_ID),
      criteria: criteriaIn(siField(block, 'Acceptance criteria')),
      doneBy: siField(block, 'Done by'),
    })),
  }
}

function staleTrace({ root, trace }) {
  const text = readIfThere(root, trace)
  const source = frontmatterField(text, 'source')
  // `message`, or a path with a note after it: there is no file whose hash can be taken again.
  if (!source || !existsSync(join(root, source))) return []
  const now = createHash('sha256').update(readFileSync(join(root, source))).digest('hex')
  return now === frontmatterField(text, 'source_sha256') ? [] : [finding('IC', 'trace-stale', source, `the request changed after the tickets were cut: its sha256 is now ${now}`)]
}

function missingSources({ root, ticket, design }) {
  return [ticket, design].filter((path) => path && !existsSync(join(root, path))).map((path) => finding('GR', 'path-missing', path, 'the plan names it and it is not on disk'))
}

function miscountedSis({ planned, sis }) {
  return planned === sis.length ? [] : [finding('IC', 'sis-miscounted', 'sis_planned', `the frontmatter says ${planned} and the plan has ${sis.length}`)]
}

function ticketEdits({ ticket, sis }) {
  if (!ticket) return []
  const namesTheTicket = (actions) => actions.includes(ticket) || actions.includes(`issues/${basename(ticket)}`)
  return sis.filter(({ actions }) => namesTheTicket(actions)).map(({ id }) => finding('IC', 'si-edits-ticket', id, 'its actions name the ticket file: the owner amends a ticket, and /tm-acceptance marks its criteria'))
}

// A row of the coverage table accounts for a criterion even when no SI builds it ("none: moved to
// ticket 02"): whether that reason holds is the validator's to judge.
function unownedCriteria({ root, ticket, sis, covered }) {
  const asked = [...readIfThere(root, ticket).matchAll(TICKET_CRITERION)].map(([, criterion]) => criterion)
  const owned = new Set([...covered, ...sis.flatMap(({ criteria }) => criteria)])
  return asked.filter((criterion) => !owned.has(criterion)).map((criterion) => finding('CV', 'ac-unowned', criterion, 'no SI names it among its acceptance criteria, and the coverage table has no row for it'))
}

function unknownDependencies({ sis }) {
  const known = new Set(sis.map(({ id }) => id))
  return sis.flatMap(({ id, dependencies }) => dependencies.filter((dependency) => !known.has(dependency)).map((dependency) => finding('DG', 'dependency-unknown', id, `depends on ${dependency}, which the plan does not have`)))
}

function dependencyCycles({ sis }) {
  const waitsOn = new Map(sis.map(({ id, dependencies }) => [id, dependencies]))
  const reaches = (from, target, seen = new Set()) =>
    (waitsOn.get(from) ?? []).some((next) => next === target || (!seen.has(next) && reaches(next, target, seen.add(next))))
  const inACycle = sis.map(({ id }) => id).filter((id) => reaches(id, id))
  return inACycle.length ? [finding('DG', 'dependency-cycle', inACycle.join(', '), 'these SIs wait on each other')] : []
}

function unknownDoers({ sis }) {
  return sis.filter(({ doneBy }) => doneBy && !DOERS.test(doneBy)).map(({ id }) => finding('IC', 'done-by-unknown', id, '`Done by` is `owner (...)` for a step only the owner can do, and is left out otherwise'))
}

function scriptExists({ root, folder, script }) {
  const manifest = join(root, folder, 'package.json')
  return existsSync(manifest) && script in (JSON.parse(readFileSync(manifest, 'utf8')).scripts ?? {})
}

function judgeScript({ root, folder, tool, script }) {
  if (scriptExists({ root, folder, script })) return 'present'
  const binaries = join(root, folder, 'node_modules', '.bin')
  if (tool === RUNS_SCRIPTS_ONLY) return 'missing'
  if (!existsSync(binaries)) return 'not judged'
  return existsSync(join(binaries, script)) ? 'present' : 'missing'
}

const heldOrMissing = (held) => (held ? 'present' : 'missing')

const ownFoldersOf = (folder) =>
  readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isDirectory() && !entry.name.startsWith('.') && !NEVER_THE_PROJECTS_OWN.includes(entry.name)).map(({ name }) => join(folder, name))

function holdsWithin(folder, manifest, foldersDeep = FOLDERS_DEEP_A_MANIFEST_IS_SOUGHT) {
  if (!existsSync(folder)) return false
  if (existsSync(join(folder, manifest))) return true
  return foldersDeep > 0 && ownFoldersOf(folder).some((inner) => holdsWithin(inner, manifest, foldersDeep - 1))
}
// `RAILS_ENV=test bin/rails test` runs `bin/rails`.
const afterItsVariables = (words) => words.filter((word, index) => !words.slice(0, index + 1).every((before) => SETS_A_VARIABLE.test(before)))
const routerLists = ({ root, command }) => readIfThere(root, ROUTER).includes(`\`${command}\``)

// `present` or `missing` by what the repository holds for the command's runner: a file it runs, a
// target, a manifest, a script. `not judged` for a runner none of that tells about.
function judgeByRunner({ root, folder, call }) {
  const [tool = '', first, second] = afterItsVariables(call.split(/\s+/))
  if (tool.includes('/')) return WRITTEN_TO_RUN.test(tool) && !OUTSIDE_THE_REPOSITORY.test(tool) ? heldOrMissing(existsSync(join(root, folder, tool))) : 'not judged'
  if (tool === 'make' && first) return heldOrMissing(new RegExp(`^${first}:`, 'm').test(readIfThere(root, join(folder, 'Makefile'))))
  if (Object.hasOwn(MANIFEST_OF_RUNNER, tool)) return heldOrMissing(holdsWithin(join(root, folder), MANIFEST_OF_RUNNER[tool]))
  const script = first === 'run' ? second : first
  if (!PACKAGE_MANAGERS.includes(tool) || !script || script.startsWith('-') || MANAGER_COMMANDS.has(script)) return 'not judged'
  return judgeScript({ root, folder, tool, script })
}

// A command no runner here tells about is still the project's when its guidelines list it as written.
function judgeCommand({ root, command }) {
  const [, folder = '.', call = command] = command.match(ENTERS_A_FOLDER) ?? []
  const verdict = judgeByRunner({ root, folder, call })
  return verdict === 'not judged' && routerLists({ root, command }) ? 'present' : verdict
}

const CHECKS = [staleTrace, missingSources, miscountedSis, ticketEdits, unownedCriteria, unknownDependencies, dependencyCycles, unknownDoers]

/** The mechanical findings of a plan, and the deliverable commands this script could not judge. */
export function checkPlan({ root, planPath }) {
  const plan = readPlan({ root, planPath })
  const judged = plan.commands.map((command) => ({ command, verdict: judgeCommand({ root, command }) }))
  const missingCommands = judged.filter(({ verdict }) => verdict === 'missing').map(({ command }) => finding('DL', 'command-missing', command, 'the repository does not hold what this command runs: no such script, target or file, or no manifest for its runner'))
  return {
    plan: planPath,
    findings: [...CHECKS.flatMap((check) => check(plan)), ...missingCommands],
    not_judged: judged.filter(({ verdict }) => verdict === 'not judged').map(({ command }) => command),
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const planPath = process.argv[2]
  if (!planPath) throw new Error('Usage: node plan-check.mjs <plan.md>')
  console.log(JSON.stringify(checkPlan({ root: process.cwd(), planPath }), null, 2))
}
