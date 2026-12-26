// The server of Ant Scribble: it serves the website and the web app, keeps the key, and gives each ant its own
// route. The boss that decides who works and when lives in the app, next to the notes.
import type Anthropic from '@anthropic-ai/sdk'
import { compare, solve } from './agents/engineer.ts'
import { polish } from './agents/literary.ts'
import { fileNote, planSteps, readPage } from './agents/organizer.ts'
import { teach } from './agents/teacher.ts'
import { isDay } from './checks.ts'
import { AgentError } from './claude.ts'
import { findFormula } from './formulas.ts'
import { charge, type Env, enter } from './limits.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, x-device',
  'Access-Control-Max-Age': '86400',
}

type Body = Record<string, unknown>
type Work = (env: Env, body: Body) => Promise<Body & { microUsd: number }>

class BadRequest extends Error {}

const text = (body: Body, name: string, max: number): string => {
  const value = body[name]
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') throw new BadRequest(`${name} must be text`)
  if (value.length > max) throw new BadRequest(`${name} is too long`)
  return value
}
const needed = (body: Body, name: string, max: number): string => {
  const value = text(body, name, max)
  if (!value.trim()) throw new BadRequest(`${name} is missing`)
  return value
}
const lang = (body: Body) => (/^es/i.test(text(body, 'lang', 10)) ? 'Spanish' : 'English')

const BLOCKS = new Set(['text', 'tool_use', 'tool_result', 'thinking', 'redacted_thinking'])

/** Only conversation goes through: no images, files or server tools smuggled into the chat. */
function conversation(body: Body): Anthropic.MessageParam[] {
  const messages = body.messages
  if (!Array.isArray(messages) || !messages.length || messages.length > 60) throw new BadRequest('messages')
  if (JSON.stringify(messages).length > 120_000) throw new BadRequest('The conversation is too long')
  for (const message of messages) {
    if (message?.role !== 'user' && message?.role !== 'assistant') throw new BadRequest('messages')
    if (typeof message.content === 'string') continue
    if (!Array.isArray(message.content)) throw new BadRequest('messages')
    if (!message.content.every((block: { type?: string }) => BLOCKS.has(block?.type ?? '')))
      throw new BadRequest('messages')
  }
  return messages.map(({ role, content }) => ({ role, content }))
}

const routes: Record<string, Work> = {
  '/api/read': async (env, body) => {
    const image = text(body, 'image', 5_000_000)
    const written = text(body, 'text', 20_000)
    if (!image && !written.trim()) throw new BadRequest('A photo or a text is needed')
    const mime = text(body, 'mime', 20) || 'image/jpeg'
    if (!/^image\/(jpeg|png|webp)$/.test(mime)) throw new BadRequest('mime')
    const day = text(body, 'today', 10)
    return readPage(env.ANTHROPIC_API_KEY, {
      ...(image ? { image, mime } : { text: written }),
      today: isDay(day) ? day : new Date().toISOString().slice(0, 10),
      lang: lang(body),
    })
  },
  '/api/file': (env, body) =>
    fileNote(env.ANTHROPIC_API_KEY, {
      title: text(body, 'title', 200),
      text: needed(body, 'text', 30_000),
      map: text(body, 'map', 40_000),
      wish: text(body, 'wish', 300),
    }),
  '/api/polish': (env, body) => polish(env.ANTHROPIC_API_KEY, { text: needed(body, 'text', 20_000) }),
  '/api/solve': async (env, body) => {
    const statement = needed(body, 'statement', 4000)
    const work = text(body, 'work', 4000)
    const answer = text(body, 'answer', 600)
    const { solution, microUsd } = await solve(env.ANTHROPIC_API_KEY, statement, text(body, 'formulas', 7000))
    // Without a confirmed answer nobody gets told that their notebook is wrong.
    if (!solution.confirmed && solution.kind === 'calculated') {
      return { solution, comparison: { verdict: 'unclear', line: '', why: '', fix: '' }, microUsd }
    }
    const second = await compare(env.ANTHROPIC_API_KEY, {
      statement,
      work,
      answer,
      solution,
      lang: lang(body),
    })
    return { solution, comparison: second.comparison, microUsd: microUsd + second.microUsd }
  },
  '/api/plan': (env, body) =>
    planSteps(env.ANTHROPIC_API_KEY, {
      event: needed(body, 'event', 400),
      notes: text(body, 'notes', 20_000),
      lang: lang(body),
    }),
  '/api/chat': (env, body) =>
    teach(env.ANTHROPIC_API_KEY, {
      messages: conversation(body),
      map: text(body, 'map', 40_000),
      agenda: text(body, 'agenda', 10_000),
      now: text(body, 'now', 60),
      lang: lang(body),
    }),
  '/api/formula': (env, body) =>
    findFormula(
      env.DB,
      env.ANTHROPIC_API_KEY,
      needed(body, 'query', 120),
      lang(body) === 'Spanish' ? 'es' : 'en',
    ),
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS })

/** Python can take a minute. A space every few seconds keeps the connection open, and JSON ignores spaces. */
function patient(work: Promise<Body>): Response {
  const { readable, writable } = new TransformStream()
  const writer = writable.getWriter()
  const encoder = new TextEncoder()
  const beat = setInterval(() => writer.write(encoder.encode(' ')).catch(() => {}), 8000)
  work
    .then((body) => writer.write(encoder.encode(JSON.stringify(body))))
    .catch(() => {})
    .finally(() => {
      clearInterval(beat)
      writer.close().catch(() => {})
    })
  return new Response(readable, { headers: { ...CORS, 'content-type': 'application/json' } })
}

async function report(env: Env, body: Body): Promise<Response> {
  await env.DB.prepare('INSERT INTO reports (agent, reason, answer) VALUES (?, ?, ?)')
    .bind(needed(body, 'agent', 30), text(body, 'reason', 500), needed(body, 'answer', 4000))
    .run()
  return json({ ok: true })
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const { pathname } = new URL(request.url)
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS })
    if (pathname === '/api/health') return json({ ok: true })
    const work = routes[pathname]
    if (request.method !== 'POST' || (!work && pathname !== '/api/report')) {
      return json({ ok: false, error: 'not_found' }, 404)
    }

    let body: Body
    try {
      body = await request.json()
      if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new Error()
    } catch {
      return json({ ok: false, error: 'bad_request', detail: 'JSON expected' }, 400)
    }

    const pass = await enter(env, request)
    if (!pass) return json({ ok: false, error: 'limit' }, 429)

    const answer = async (): Promise<Body> => {
      try {
        const { microUsd, ...result } = await (work as Work)(env, body)
        await charge(env, pass, microUsd)
        return { ok: true, ...result, microUsd: Math.round(microUsd) }
      } catch (error) {
        if (error instanceof BadRequest) return { ok: false, error: 'bad_request', detail: error.message }
        if (error instanceof AgentError) {
          await charge(env, pass, error.microUsd)
          return { ok: false, error: error.code }
        }
        console.error(pathname, error)
        return { ok: false, error: 'failed' }
      }
    }
    if (pathname === '/api/report') {
      try {
        return await report(env, body)
      } catch (error) {
        return json({ ok: false, error: 'bad_request', detail: String(error) }, 400)
      }
    }
    const working = answer()
    // If the student closes the app the call still gets charged to the budget.
    ctx.waitUntil(working)
    return patient(working)
  },
} satisfies ExportedHandler<Env>
