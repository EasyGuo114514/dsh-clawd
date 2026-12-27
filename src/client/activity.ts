import { actForTool } from '../engine/acts'
import type { Act, Cut, Doing, Mail, OwnWork } from '../types'

/**
 * What Clawd is doing, worked out from the DeepSeek Harness snapshots.
 *
 * He only ever looks at the kind of a node or block, the status of a step, whether a retry is in flight, whether a
 * compaction has landed, whether a user message came from another session, and the name of a tool. He never reads
 * message text, reasoning text or tool arguments.
 */

/** The DSH tool names he knows, in lower case, and what he acts out for each. */
const DSH_ACTS: Readonly<Record<string, Act>> = {
  bash: 'command',
  pwsh: 'command',
  read: 'read',
  grep: 'read',
  glob: 'read',
  lsp: 'read',
  skill: 'read',
  edit: 'code',
  write: 'code',
  apply_patch: 'code',
  str_replace_editor: 'code',
  web_search: 'web',
  web_fetch: 'web',
  subagent: 'team',
  subagent_fork: 'team',
  send_message: 'reply',
  session_send_message: 'reply',
}

/** The tool names that stand for an agent working for him, and so get a mini. */
const SUBAGENT = /^subagent(?:_|$)/
/** The tool names that carry a message to another agent or session, and so send a letter. */
const SENDS = /^(?:session_)?send_message$/

/** What Clawd acts out for a DSH tool, by its name alone; `undefined` to carry on as he was. */
export const actForDshTool = (tool: string): Act | undefined => {
  const name = tool.toLowerCase()
  const known = DSH_ACTS[name]

  return known ?? actForTool(name)
}

const OWN_WORK: ReadonlySet<Act> = new Set<Act>(['command', 'reply', 'code', 'read', 'web'])
const isOwnWork = (act: Act | undefined): act is OwnWork => act !== undefined && OWN_WORK.has(act)

/** One block of an assistant step. Only `kind` is ever read. */
export type Block = { readonly kind: string }

/** The root of a tool row: in progress while it has no `kind`, settled once it carries `tool-result`. */
export type ToolRoot = {
  readonly kind?: string
  readonly phase?: 'preparing' | 'start'
  readonly callId?: string
  readonly name?: string
  readonly isError?: boolean
  readonly call?: { readonly name?: string } | null
}

export type ChatNode = { readonly kind: string; readonly data?: unknown }

/** The part of the Chat snapshot he reads. */
export type ChatView = {
  readonly order: readonly string[]
  readonly nodes: { get(key: string): ChatNode | undefined }
}

/** The part of the Session snapshot he reads. */
export type SessionView = {
  readonly running: boolean
  readonly lastAgentError?: string | null
  readonly awaitingFirstTurn?: boolean
}

export type RunningTool = { readonly callId: string; readonly name: string; readonly isSubagent: boolean }

/** What the snapshots say, before he decides how to act it out. */
export type Facts = {
  readonly runningTools: readonly RunningTool[]
  readonly failedCalls: ReadonlySet<string>
  readonly settledCalls: ReadonlySet<string>
  /** Call ids of send tools that went through, in order. */
  readonly sentCalls: readonly string[]
  /** Keys of user messages that came from another session, in order. */
  readonly lettersIn: readonly string[]
  readonly retrying: boolean
  readonly compaction: { readonly compaction?: unknown } | undefined
  readonly lastAssistantStatus: string | undefined
  readonly hasText: boolean
  readonly hasReasoning: boolean
  /** The name of every tool row in order, running or settled, so the last work of a response can be read off it. */
  readonly toolNames: readonly string[]
}

/** Whether a user node came in from another session: only the source's kind is looked at, never the text. */
const isLetterFromSession = (data: Record<string, unknown> | undefined): boolean =>
  (data?.source as { readonly kind?: unknown } | undefined)?.kind === 'agent-message'

/** Reads the snapshots in `order`, so "the latest assistant step" and the running tools are the real ones. */
export const factsOf = (chat: ChatView): Facts => {
  const runningTools: RunningTool[] = []
  const failedCalls = new Set<string>()
  const settledCalls = new Set<string>()
  const sentCalls: string[] = []
  const lettersIn: string[] = []
  const toolNames: string[] = []
  let retrying = false
  let compaction: Facts['compaction']
  let lastAssistant: { readonly status?: string; readonly blocks?: readonly Block[] } | undefined

  for (const key of chat.order) {
    const node = chat.nodes.get(key)
    if (node === undefined) continue
    const data = node.data as Record<string, unknown> | undefined

    if (node.kind === 'assistant-step') {
      lastAssistant = data as { status?: string; blocks?: readonly Block[] } | undefined
    } else if (node.kind === 'tool-call') {
      const root = data?.root as ToolRoot | undefined
      if (root === undefined) continue
      const callId = typeof root.callId === 'string' ? root.callId : ''
      const name = String(root.name ?? root.call?.name ?? '').toLowerCase()
      toolNames.push(name)
      if (root.kind === undefined) {
        runningTools.push({ callId, name, isSubagent: SUBAGENT.test(name) })
      } else {
        settledCalls.add(callId)
        if (root.isError === true) failedCalls.add(callId)
        else if (SENDS.test(name)) sentCalls.push(callId)
      }
    } else if (node.kind === 'model-retry') {
      retrying = data?.inFlight === true
    } else if (node.kind === 'manual-compaction') {
      compaction = data as Facts['compaction']
    } else if (node.kind === 'user' && isLetterFromSession(data)) {
      lettersIn.push(key)
    }
  }

  const blocks: readonly Block[] = Array.isArray(lastAssistant?.blocks) ? lastAssistant.blocks : []
  let hasText = false
  let hasReasoning = false
  for (const block of blocks) {
    if (block.kind === 'text') hasText = true
    else if (block.kind === 'reasoning') hasReasoning = true
  }

  return {
    runningTools,
    failedCalls,
    settledCalls,
    sentCalls,
    lettersIn,
    retrying,
    compaction,
    lastAssistantStatus: lastAssistant?.status,
    hasText,
    hasReasoning,
    toolNames,
  }
}

/** How many computers he has to sit at. */
const COMPUTERS = 5
/** How long he celebrates a response that ended well, in milliseconds. */
export const DONE_MS = 3000
/** How many helpers that didn't finish he still remembers. */
const RECENT_CUTS = 5
/** How many letters he remembers, oldest first. */
const KEPT_MAIL = 8

export type Tracker = { update(session: SessionView, chat: ChatView, at?: number): Doing }
export type TrackerOptions = {
  /** Where "now" comes from, for tests. */
  now?: () => number
  /** Which computer he takes, from 0 to `count - 1`, for tests. */
  pick?: (count: number) => number
}

/** Follows one session's snapshots over time, as a `Doing` the animation engine understands. */
export const createTracker = (options: TrackerOptions = {}): Tracker => {
  const now = options.now ?? (() => Date.now())
  const pick = options.pick ?? ((count: number) => Math.floor(Math.random() * count))
  let wasRunning = false
  let doneUntil = Number.NEGATIVE_INFINITY
  let computer = pick(COMPUTERS)
  let task: OwnWork | null = null
  let born = 0
  const helpersById = new Map<string, number>()
  let cut: { id: number; how: Cut }[] = []
  let isCompacted = false
  let mail: Mail[] = []
  let mailId = 0
  let seenIn: Set<string> | undefined
  let seenOut: Set<string> | undefined

  const post = (way: Mail['way']): void => {
    mail = [...mail, { id: ++mailId, way }].slice(-KEPT_MAIL)
  }

  const update = (session: SessionView, chat: ChatView, at: number = now()): Doing => {
    const facts = factsOf(chat)
    const running = session.running === true

    // A new response: a fresh computer, and the last work of the old one is no longer what he thinks over.
    if (running && !wasRunning) {
      task = null
      computer = pick(COMPUTERS)
      cut = []
      doneUntil = Number.NEGATIVE_INFINITY
    }
    if (!running && wasRunning) {
      const endedBadly = session.lastAgentError != null || facts.lastAssistantStatus === 'interrupted'
      doneUntil = endedBadly ? Number.NEGATIVE_INFINITY : at + DONE_MS
    }
    wasRunning = running

    // Letters: a user message relayed from another session comes in, and a send tool that went through goes out.
    if (seenIn === undefined) seenIn = new Set(facts.lettersIn)
    else {
      for (const key of facts.lettersIn) {
        if (seenIn.has(key)) continue
        seenIn.add(key)
        post('in')
      }
    }
    if (seenOut === undefined) seenOut = new Set(facts.sentCalls)
    else if (running) {
      for (const callId of facts.sentCalls) {
        if (seenOut.has(callId)) continue
        seenOut.add(callId)
        post('out')
      }
    }

    let own: OwnWork | undefined
    if (running) {
      // What he did himself in this response, oldest first: the tool rows of the turn, then tools still running.
      for (const name of facts.toolNames) {
        const act = actForDshTool(name)
        if (isOwnWork(act)) task = act
      }
      for (const tool of facts.runningTools) {
        if (tool.isSubagent) continue
        const act = actForDshTool(tool.name)
        if (isOwnWork(act)) own = act
      }
      if (own !== undefined) task = own
    }

    // One mini for each subagent that is running, oldest first, by the order they first showed up.
    const helpers: number[] = []
    const active = new Set<string>()
    if (running) {
      facts.runningTools.forEach((tool, index) => {
        if (!tool.isSubagent) return
        const key = tool.callId !== '' ? tool.callId : `anonymous-${index}`
        active.add(key)
        let id = helpersById.get(key)
        if (id === undefined) {
          id = born++
          helpersById.set(key, id)
        }
        helpers.push(id)
      })
    }
    for (const [key, id] of [...helpersById]) {
      if (active.has(key)) continue
      helpersById.delete(key)
      if (facts.failedCalls.has(key)) cut = [...cut, { id, how: 'failed' as const }].slice(-RECENT_CUTS)
      else if (!running && !facts.settledCalls.has(key)) cut = [...cut, { id, how: 'stopped' as const }].slice(-RECENT_CUTS)
    }
    helpers.sort((one, other) => one - other)

    // A manual compaction counts only while it has not landed yet and the session is still running.
    isCompacted = facts.compaction !== undefined && facts.compaction.compaction != null
    const isCompacting = running && facts.compaction !== undefined && facts.compaction.compaction == null

    let act: Act
    if (!running) {
      if (session.lastAgentError != null) act = 'lost'
      else if (facts.lastAssistantStatus === 'interrupted') act = 'pause'
      else if (session.awaitingFirstTurn === true) act = 'ponder'
      else if (at < doneUntil) act = 'done'
      else act = 'idle'
    } else if (isCompacting) {
      act = 'compact'
    } else if (facts.retrying) {
      act = 'stuck'
    } else if (own !== undefined) {
      act = own
    } else if (helpers.length > 0) {
      act = 'team'
    } else if (facts.hasText) {
      act = 'reply'
    } else if (facts.hasReasoning) {
      act = task === null ? 'ponder' : 'think'
    } else {
      act = task === null ? 'ponder' : 'think'
    }

    const doing: Doing = { act, task, computer, helpers, born, isCompacted }
    if (cut.length > 0) doing.cut = cut
    if (mail.length > 0) doing.mail = mail

    return doing
  }

  return { update }
}
