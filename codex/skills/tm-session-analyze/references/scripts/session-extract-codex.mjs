// The Codex side of the session extractor: finds a Codex rollout for a directory and turns it into the
// same segments the Claude Code side produces, so `/session-analyze` reads both alike. A rollout is one
// `{ timestamp, type, payload }` object per line; the format is not a stable interface (Codex says so),
// so this reads only what it needs and ignores every record it does not know.
//
// Kept: what the owner typed (`item_completed` with a `UserMessage`), the plugin stages they invoked
// (`$thasmorato-skills:tm-<stage>`), the assistant's text (`AgentMessage`) and the names of the tools
// it called. A generic wrapper (`exec`, which runs code that calls tools, and `multi_tool_use.parallel`)
// is named with the tools it called inside, when their names can be read safely, and `opaque` when not;
// no other tool's text is scanned, and no argument is ever kept. Dropped: the context Codex injects as user messages (AGENTS.md, environment, skill bodies),
// tool arguments and outputs, reasoning, and other agents. Not yet extracted, because the format does
// not show them reliably: denied approvals and answers to structured questions.

import { createReadStream, existsSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { join, resolve } from 'node:path'

const STAGE_MENTION = /^\$thasmorato-skills:(tm-[a-z0-9-]+)\b\s*([\s\S]*)$/
const TOOL_CALLS = new Set(['function_call', 'custom_tool_call', 'local_shell_call', 'web_search_call', 'tool_search_call'])
const SESSION_DIRS = ['sessions', 'archived_sessions']
const INNER_CALL = /\btools\.([A-Za-z_][A-Za-z0-9_]*)\s*\(/g
const TOOL_NAME = /^[A-Za-z_][A-Za-z0-9_.]*$/
const WRAPPERS = {
  exec: (payload) => [...String(payload.input ?? '').matchAll(INNER_CALL)].map(([, name]) => name),
  'multi_tool_use.parallel': (payload) => recipientsOf(payload.arguments),
}

export function createCodexSegmenter() {
  const segments = [{ compaction: null, turns: [] }]
  let pendingTools = []

  const current = () => segments[segments.length - 1]

  function accept(record) {
    if (record.type === 'compacted') return openSegment(record)
    if (record.type === 'response_item' && TOOL_CALLS.has(record.payload?.type)) {
      pendingTools.push(toolNameOf(record.payload))
      return
    }
    const item = record.type === 'event_msg' && record.payload?.type === 'item_completed' ? record.payload.item : null
    if (item?.type === 'UserMessage') return acceptOwner(record, item)
    if (item?.type === 'AgentMessage') return acceptAssistant(record, item)
  }

  function openSegment(record) {
    flushTools(record)
    segments.push({ compaction: { trigger: 'compacted', preTokens: null, at: record.timestamp }, turns: [] })
  }

  function acceptOwner(record, item) {
    const text = textOf(item)
    if (!text) return
    const stage = text.match(STAGE_MENTION)
    const base = { role: 'owner', uuid: item.id, timestamp: record.timestamp }
    current().turns.push(stage ? { ...base, kind: 'invoked', text: [stage[1], stage[2].trim()].filter(Boolean).join(' ') } : { ...base, kind: 'said', text })
  }

  function acceptAssistant(record, item) {
    current().turns.push({ role: 'assistant', kind: 'said', uuid: item.id, timestamp: record.timestamp, text: textOf(item), tools: pendingTools })
    pendingTools = []
  }

  function flushTools(record) {
    if (pendingTools.length === 0) return
    current().turns.push(toolOnlyTurn(record.timestamp, pendingTools))
    pendingTools = []
  }

  /** The segments so far; tools called after the last message close the last one as a tool-only turn. */
  function segmentsSoFar() {
    if (pendingTools.length === 0) return segments
    const last = current()
    const closing = toolOnlyTurn(last.turns.at(-1)?.timestamp ?? '', pendingTools)
    return [...segments.slice(0, -1), { ...last, turns: [...last.turns, closing] }]
  }

  return { accept, segments: segmentsSoFar }
}

function toolNameOf(payload) {
  const name = payload.name ?? payload.type
  const inner = WRAPPERS[name]?.(payload)
  if (!inner) return name
  return `${name}(${inner.length ? inner.join(', ') : 'opaque'})`
}

function recipientsOf(args) {
  try {
    const uses = JSON.parse(args ?? '{}').tool_uses ?? []
    return uses.map((use) => String(use.recipient_name ?? '').replace(/^functions\./, '')).filter((name) => TOOL_NAME.test(name))
  } catch {
    return []
  }
}

function toolOnlyTurn(timestamp, tools) {
  return { role: 'assistant', kind: 'said', uuid: `tools-${timestamp}`, timestamp, text: '', tools }
}

function textOf(item) {
  return (item.content ?? [])
    .map((part) => part.text ?? '')
    .join('\n')
    .trim()
}

/** The rollout of `cwd`: the one named by `sessionId`, else the most recent owner session there. */
// With no id, `passOver` says which rollouts are not a working session: the one that is asking.
/** The rollout of every session the owner started, with the id and the directory its first line records. */
export async function codexSessions({ codexHome }) {
  const sessions = []
  for (const path of SESSION_DIRS.flatMap((dir) => rolloutsUnder(join(codexHome, dir)))) {
    const meta = await sessionMetaOf(path)
    if (meta && !isSubagent(meta.source)) sessions.push({ path, id: meta.id, cwd: meta.cwd ?? '' })
  }
  return sessions
}

async function codexSessionsIn({ codexHome, cwd }) {
  const target = canonical(cwd)
  return (await codexSessions({ codexHome })).filter((session) => canonical(session.cwd) === target)
}

export async function resolveCodexTranscript({ codexHome, cwd, sessionId, passOver = () => false }) {
  const candidates = (await codexSessionsIn({ codexHome, cwd })).filter(({ path, id }) => !sessionId || id === sessionId || path.includes(sessionId)).map(({ path }) => path)
  if (candidates.length === 0) {
    const which = sessionId ? `session ${sessionId}` : 'a session'
    throw new Error(`No Codex ${which} for ${cwd} under ${SESSION_DIRS.map((dir) => join(codexHome, dir)).join(' or ')}`)
  }
  const newestFirst = candidates.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
  const working = sessionId ? newestFirst[0] : newestFirst.find((rollout) => !passOver(rollout))
  if (!working) throw new Error(`No working Codex session for ${cwd}: every rollout only ran the analyzer. Name one with --session <id>.`)
  return working
}

/** The session id a rollout records, read from its first line. */
export async function codexSessionIdOf(path) {
  return (await sessionMetaOf(path))?.id
}

function rolloutsUnder(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { recursive: true })
    .filter((path) => /(^|\/)rollout-[^/]*\.jsonl$/.test(path))
    .map((path) => join(dir, path))
}

async function sessionMetaOf(path) {
  const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity })
  for await (const line of lines) {
    lines.close()
    try {
      const record = JSON.parse(line)
      return record.type === 'session_meta' ? record.payload : null
    } catch {
      return null
    }
  }
  return null
}

function isSubagent(source) {
  if (typeof source === 'string') return /sub_?agent/i.test(source)
  return source !== null && typeof source === 'object' && Object.keys(source).some((key) => /sub_?agent/i.test(key))
}

function canonical(path) {
  const absolute = resolve(path)
  try {
    return realpathSync(absolute)
  } catch {
    return absolute
  }
}
