// The way to the server. Answers can take a minute because Python takes its time.
import { Platform } from 'react-native'
import type { Comparison, Kind, Solution } from '../core/types.ts'
import { language } from '../words'
import { get } from './store'

export const PUBLIC = 'https://ant-scribble.pages.dev'

/** In the browser it is the same site it came from. The phone and the desktop app use the public address. */
export const SERVER =
  process.env.EXPO_PUBLIC_SERVER ??
  (Platform.OS === 'web' && location.protocol.startsWith('http') && !location.hostname.endsWith('.local')
    ? location.origin
    : PUBLIC)

export type Trouble =
  | 'offline'
  | 'limit'
  | 'pages'
  | 'busy'
  | 'timeout'
  | 'refused'
  | 'too_long'
  | 'failed'
  | 'bad_request'
  | 'bad_code'

export class ServerError extends Error {
  code: Trouble
  constructor(code: Trouble) {
    super(code)
    this.code = code
  }
}

export async function call<T>(route: string, body: object, seconds = 100): Promise<T> {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), seconds * 1000)
  const { device } = get()
  let answer: { ok: boolean; error?: Trouble } & T
  try {
    const reply = await fetch(`${SERVER}/api/${route}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-device': device },
      body: JSON.stringify({ lang: language(), ...body }),
      signal: stop.signal,
    })
    answer = await reply.json()
  } catch {
    throw new ServerError(stop.signal.aborted ? 'timeout' : 'offline')
  } finally {
    clearTimeout(timer)
  }
  if (!answer.ok) throw new ServerError(answer.error ?? 'failed')
  return answer
}

export interface PageReply {
  page: {
    usable: boolean
    problem: string
    language: string
    title: string
    body: string
    exercises: { statement: string; work: string; answer: string }[]
    events: {
      title: string
      subject: string
      kind: Kind
      written: string
      date: string
      time: string
      sure: boolean
    }[]
  }
}
export interface PolishReply {
  text: string
  changes: { before: string; after: string }[]
  rejected: boolean
}
export interface PlaceReply {
  place: { subject: string; topic: string; level: number; line: string }
}
export interface SolveReply {
  solution: Solution
  comparison: Comparison
}
export interface PlanReply {
  steps: { text: string; minutes: number; note: string }[]
}
export interface FormulaReply {
  found: { title: string; section: string; text: string; url: string } | null
}
export type Block =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, string> }
  | { type: 'tool_result'; tool_use_id: string; content: string }
  | { type: 'thinking'; thinking: string; signature: string }
export interface ChatReply {
  content: Block[]
  stop: string
}
