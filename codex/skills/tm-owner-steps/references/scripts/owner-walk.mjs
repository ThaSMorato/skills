#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'

// Some steps only a person can do: a login on a third party's dashboard, a key shown once. A walk is
// the list of those steps, written by the agent as data. `run` takes the owner through it in their own
// terminal and writes what they paste to the env file; `check` is what the agent runs afterwards. The
// code that touches a secret is this file, written once and tested, and no path of it prints a value.

export const SUBCOMMANDS = ['run', 'check']

const VARIABLE_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
// An env file another tool wrote may export its variables, pad the equals sign and end its lines in CRLF.
const ENV_LINE = /^\s*(?<exported>export\s+)?(?<name>[A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?<written>.*?)\s*$/
const NO_LINE_TO_READ = /^\s*(#.*)?$/
// A value every reader of an env file takes the same way: bare, with nothing a shell or a dotenv
// library would cut, expand or join, or whole inside one pair of quotes. Any other line is not read:
// what a check prints of it could not be hidden.
const BARE_VALUE = /^(?<value>[^\s"'#;$`\\]*)$/
const DOUBLE_QUOTED_VALUE = /^"(?<value>[^"\\$`]*)"$/
const SINGLE_QUOTED_VALUE = /^'(?<value>[^']*)'$/
const VALUE_SHAPES = [BARE_VALUE, DOUBLE_QUOTED_VALUE, SINGLE_QUOTED_VALUE]
const REQUIRED_OF_A_STEP = ['source', 'done_when']
const ANY_SHAPE = ''
const OUTPUT_SHOWN = 200
const SHORTEST_VALUE_HIDDEN = 8
const HIDDEN = '***'
const CALL_TIMEOUT_MS = 30_000
const OPENER = { darwin: ['open'], win32: ['cmd', '/c', 'start', ''] }

const capturesOf = (walk) => walk.steps.flatMap((step) => step.capture ?? [])

export function readWalk(path) {
  const walk = JSON.parse(readFileSync(path, 'utf8'))
  walk.steps.forEach(assertStepIsComplete)
  if (capturesOf(walk).length && !walk.env_file) throw new Error(`${path}: no env_file, and a step captures a value`)
  return walk
}

function assertStepIsComplete(step, index) {
  const name = step.title ? `step "${step.title}"` : `step ${index + 1}`
  if (!step.title) throw new Error(`${name} has no title`)
  for (const field of REQUIRED_OF_A_STEP) {
    if (!step[field]) throw new Error(`${name} has no ${field}`)
  }
  for (const capture of step.capture ?? []) assertCaptureIsUsable(capture, name)
}

function assertCaptureIsUsable(capture, stepName) {
  if (!VARIABLE_NAME.test(capture.name ?? '')) throw new Error(`${stepName}: "${capture.name}" is not a variable name`)
  try {
    new RegExp(capture.format ?? ANY_SHAPE)
  } catch (cause) {
    throw new Error(`${stepName}: the format of ${capture.name} is not a regular expression`, { cause })
  }
}

export async function runWalk({ walk, root, io }) {
  if (capturesOf(walk).length) assertGitWillNotCommit(root, walk.env_file)
  const steps = []
  for (const [index, step] of walk.steps.entries()) {
    showStep(io, step, `Step ${index + 1} of ${walk.steps.length}`)
    steps.push(await walkStep({ step, envPath: join(root, walk.env_file ?? ''), io }))
  }
  return { walk: walk.walk, steps }
}

// A tracked file is never ignored, so the one question covers both ways a secret reaches a commit.
function assertGitWillNotCommit(root, envFile) {
  const git = (...args) => spawnSync('git', ['-C', root, ...args], { stdio: 'ignore' }).status
  const inRepository = git('rev-parse', '--is-inside-work-tree') === 0
  if (inRepository && git('check-ignore', '-q', envFile) !== 0) {
    throw new Error(`${envFile} is not ignored by git: add it to .gitignore before a secret is written to it`)
  }
}

function showStep(io, step, place) {
  io.say(`\n${place}: ${step.title}`)
  io.say(`Source: ${step.source}`)
  if (step.source_gap) io.say(`Not in the source: ${step.source_gap}`)
  if (step.open) io.say(`Open: ${step.open}`)
  ;(step.do ?? []).forEach((action, index) => io.say(`  ${index + 1}. ${action}`))
  io.say(`Done when: ${step.done_when}`)
}

async function walkStep({ step, envPath, io }) {
  if (step.open) io.open(step.open)
  const written = []
  for (const capture of step.capture ?? []) {
    const value = await answerFor(capture, io)
    if (value === '') return { title: step.title, status: 'skipped', written }
    writeFileSync(envPath, withVariable(envTextOf(envPath), capture.name, value))
    written.push(capture.name)
  }
  const confirmation = await io.ask('Done? [y/n] ')
  return { title: step.title, status: /^y/i.test(confirmation.trim()) ? 'done' : 'skipped', written }
}

async function answerFor(capture, io) {
  const ask = capture.secret ? io.askSecret : io.ask
  const shape = new RegExp(capture.format ?? ANY_SHAPE)
  for (;;) {
    const value = (await ask(`${capture.name} (empty to skip): `)).trim()
    if (value === '' || shape.test(value)) return value
    io.say(`That does not look like ${capture.name}: it has to match ${capture.format}. Paste it again.`)
  }
}

const envTextOf = (envPath) => (existsSync(envPath) ? readFileSync(envPath, 'utf8') : '')

function withVariable(envText, name, value) {
  const lines = envText.split('\n')
  const at = lines.findIndex((existing) => existing.match(ENV_LINE)?.groups.name === name)
  if (at === -1) return `${envText}${envText === '' || envText.endsWith('\n') ? '' : '\n'}${name}=${value}\n`
  lines[at] = `${lines[at].match(ENV_LINE).groups.exported ?? ''}${name}=${value}`
  return lines.join('\n')
}

export function checkWalk({ walk, root, confirmed = [] }) {
  const env = envOf(walk.env_file ? envTextOf(join(root, walk.env_file)) : '')
  const { variables } = env
  const shown = { variables, secrets: hiddenValuesOf(walk, env), unread: [...capturesNotRead(walk, variables), ...env.unread], root }
  const steps = walk.steps.map((step) => (step.capture?.length || step.check ? checkedByScript(step, shown) : confirmedByOwner(step, confirmed)))
  return { walk: walk.walk, done: steps.every(({ status }) => status === 'done'), steps }
}

// One entry per line that says something: a variable with the value every reader takes, or the number
// of a line this script cannot read as they would.
function linesOf(envText) {
  const saying = envText.split('\n').map((text, index) => ({ text, number: index + 1 })).filter(({ text }) => !NO_LINE_TO_READ.test(text))
  return saying.map(({ text, number }) => {
    const variable = text.match(ENV_LINE)?.groups
    const read = VALUE_SHAPES.map((shape) => variable?.written.match(shape)).find(Boolean)
    return read ? { number, name: variable.name, value: read.groups.value } : { number }
  })
}

// The variables as a shell leaves them (the last line of a name wins), every value written, and the
// lines not read.
function envOf(envText) {
  const lines = linesOf(envText)
  const read = lines.filter(({ name }) => name)
  return {
    variables: Object.fromEntries(read.map(({ name, value }) => [name, value])),
    values: read.map(({ value }) => value),
    unread: lines.filter(({ name }) => !name).map(({ number }) => `line ${number} of the env file`),
  }
}

// What a call prints is shown to the agent when it fails. Every value this walk captured is hidden in
// it, and so is any other long value of the env file: a call can print a neighbour's secret too.
function hiddenValuesOf(walk, { variables, values }) {
  const captured = capturesOf(walk).map(({ name }) => variables[name])
  const long = values.filter((value) => value.length >= SHORTEST_VALUE_HIDDEN)
  return [...new Set([...captured, ...long])].filter(Boolean).sort((a, b) => b.length - a.length)
}

// A value this script did not read with its shape cannot be hidden: it may sit in the file in a form
// the reading missed. While one capture of the walk is in that state, or one line of the env file was
// not read, no call's output is shown.
const capturesNotRead = (walk, variables) => capturesOf(walk).filter((capture) => !shapeOf(capture, variables[capture.name]).format).map(({ name }) => name)

function checkedByScript(step, shown) {
  const captures = (step.capture ?? []).map((capture) => shapeOf(capture, shown.variables[capture.name]))
  const call = step.check ? callOf(step, shown) : undefined
  const passed = captures.every(({ present, format }) => present && format) && (call?.matched ?? true)
  return { title: step.title, done_when: step.done_when, status: passed ? 'done' : 'waiting', by: 'check', ...(captures.length && { captures }), ...(call && { call }) }
}

function shapeOf(capture, value) {
  const present = Boolean(value)
  return { name: capture.name, present, format: present && new RegExp(capture.format ?? ANY_SHAPE).test(value) }
}

function callOf(step, { variables, secrets, unread, root }) {
  const ran = spawnSync('sh', ['-c', step.check], { cwd: root, env: { ...process.env, ...variables }, encoding: 'utf8', timeout: CALL_TIMEOUT_MS })
  const answer = (ran.stdout ?? '').trim()
  const matched = step.expect === undefined ? ran.status === 0 : answer === step.expect
  if (matched) return { matched }
  if (unread.length) return { matched, output_withheld: unread }
  const said = ran.error ? ran.error.message : answer || (ran.stderr ?? '').trim()
  return { matched, output: secrets.reduce((text, secret) => text.replaceAll(secret, HIDDEN), said).slice(0, OUTPUT_SHOWN) }
}

const confirmedByOwner = (step, confirmed) => ({ title: step.title, done_when: step.done_when, status: confirmed.includes(step.title) ? 'done' : 'waiting', by: 'owner' })

const resultPathOf = (walkPath) => `${walkPath.replace(/\.json$/, '')}.result.json`

// readline echoes what is typed by writing it to its output: a secret is typed with that output shut.
function ownerTerminal() {
  const echo = { shut: false }
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!echo.shut) process.stdout.write(chunk, encoding)
      done()
    },
  })
  const lines = createInterface({ input: process.stdin, output, terminal: true })
  const askSecret = async (question) => {
    process.stdout.write(question)
    echo.shut = true
    try {
      return await lines.question('')
    } finally {
      echo.shut = false
      process.stdout.write('\n')
    }
  }
  const open = (url) => {
    const [command, ...args] = OPENER[process.platform] ?? ['xdg-open']
    spawnSync(command, [...args, url], { stdio: 'ignore' })
  }
  return { say: (text) => console.log(text), open, ask: (question) => lines.question(question), askSecret, close: () => lines.close() }
}

async function runInTheOwnersTerminal(walkPath, root) {
  if (!process.stdin.isTTY) throw new Error('run is typed by the owner in a terminal of their own: a secret pasted here would pass through whoever runs this shell')
  const io = ownerTerminal()
  try {
    const result = await runWalk({ walk: readWalk(walkPath), root, io })
    writeFileSync(resultPathOf(walkPath), `${JSON.stringify(result, null, 2)}\n`)
    const done = result.steps.filter(({ status }) => status === 'done').length
    io.say(`\n${done} of ${result.steps.length} steps done. Tell the agent the walk ran: it checks each step without reading what you pasted.`)
  } finally {
    io.close()
  }
}

function checkFromTheResult(walkPath, root) {
  const resultPath = resultPathOf(walkPath)
  const result = existsSync(resultPath) ? JSON.parse(readFileSync(resultPath, 'utf8')) : { steps: [] }
  const confirmed = result.steps.filter(({ status }) => status === 'done').map(({ title }) => title)
  return checkWalk({ walk: readWalk(walkPath), root, confirmed })
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    const [subcommand, walkPath, ...rest] = process.argv.slice(2)
    const root = rest[0] === '--root' ? rest[1] : process.cwd()
    if (!SUBCOMMANDS.includes(subcommand) || !walkPath) throw new Error('usage: owner-walk.mjs run|check <walk.json> [--root <path>]')
    if (subcommand === 'run') await runInTheOwnersTerminal(walkPath, root)
    else console.log(JSON.stringify(checkFromTheResult(walkPath, root), null, 2))
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
