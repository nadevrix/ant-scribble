// The server of Ant Scribble: it serves the website and the web app, keeps the key, and gives each ant its own
// route. The boss that decides who works and when lives in the app, next to the notes.
import { compare, solve } from './agents/engineer.ts'
import { polish } from './agents/literary.ts'
import { fileNote, planSteps, readPage } from './agents/organizer.ts'
import { teach } from './agents/teacher.ts'
import { BadRequest, conversation } from './chat.ts'
import { isDay } from './checks.ts'
import { AgentError, type Claude } from './claude.ts'
import { findFormula } from './formulas.ts'
import { type Env, enter, settle, today } from './limits.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, x-device',
  'Access-Control-Max-Age': '86400',
}

type Body = Record<string, unknown>
/** Room for the longest conversation with its map. Nothing the app sends gets near it. */
const MOST_LETTERS = 180_000
/** First everything the app sent is checked; only the function that comes back spends money. */
type Route = (body: Body, env: Env) => (claude: Claude) => Promise<Body>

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
const languageOf = (body: Body) => (/^es/i.test(text(body, 'lang', 10)) ? 'Spanish' : 'English')

const routes: Record<string, Route> = {
  '/api/read': (body) => {
    const image = text(body, 'image', 5_000_000)
    const written = text(body, 'text', 20_000)
    if (!image && !written.trim()) throw new BadRequest('A photo or a text is needed')
    const mime = text(body, 'mime', 20) || 'image/jpeg'
    if (!/^image\/(jpeg|png|webp)$/.test(mime)) throw new BadRequest('mime')
    const day = text(body, 'today', 10)
    const input = {
      ...(image ? { image, mime } : { text: written }),
      today: isDay(day) ? day : today(),
      lang: languageOf(body),
    }
    return async (claude) => ({ page: await readPage(claude, input) })
  },
  '/api/file': (body) => {
    const input = {
      title: text(body, 'title', 200),
      text: needed(body, 'text', 30_000),
      map: text(body, 'map', 40_000),
      wish: text(body, 'wish', 300),
    }
    return async (claude) => ({ place: await fileNote(claude, input) })
  },
  '/api/polish': (body) => {
    const input = { text: needed(body, 'text', 20_000) }
    return (claude) => polish(claude, input)
  },
  '/api/solve': (body) => {
    const statement = needed(body, 'statement', 4000)
    const notebook = {
      work: text(body, 'work', 4000),
      answer: text(body, 'answer', 600),
      lang: languageOf(body),
    }
    const formulas = text(body, 'formulas', 7000)
    return async (claude) => {
      const solution = await solve(claude, statement, formulas)
      // Without a confirmed answer nobody gets told that their notebook is wrong.
      if (!solution.confirmed && solution.kind === 'calculated') {
        return { solution, comparison: { verdict: 'unclear', line: '', why: '', fix: '' } }
      }
      return { solution, comparison: await compare(claude, { statement, ...notebook, solution }) }
    }
  },
  '/api/plan': (body) => {
    const input = {
      event: needed(body, 'event', 400),
      notes: text(body, 'notes', 20_000),
      lang: languageOf(body),
    }
    return async (claude) => ({ steps: await planSteps(claude, input) })
  },
  '/api/chat': (body) => {
    const input = {
      messages: conversation(body.messages),
      map: text(body, 'map', 40_000),
      agenda: text(body, 'agenda', 10_000),
      now: text(body, 'now', 60),
      lang: languageOf(body),
    }
    return (claude) => teach(claude, input)
  },
  '/api/formula': (body, env) => {
    const query = needed(body, 'query', 120)
    const wikipedia = languageOf(body) === 'Spanish' ? 'es' : 'en'
    return async (claude) => ({ found: await findFormula(env.DB, claude, query, wikipedia) })
  },
  '/api/report': (body, env) => {
    const report = [needed(body, 'agent', 30), text(body, 'reason', 500), needed(body, 'answer', 4000)]
    return async () => {
      await env.DB.prepare('INSERT INTO reports (agent, reason, answer) VALUES (?, ?, ?)')
        .bind(...report)
        .run()
      return {}
    }
  },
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

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const { pathname, origin } = new URL(request.url)
    // Screens of the web app are not files: they all open the same page.
    if (pathname.startsWith('/app/')) return env.ASSETS.fetch(`${origin}/app/`)
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS })
    if (pathname === '/api/health') return json({ ok: true })
    const route = routes[pathname]
    if (!route || request.method !== 'POST') return json({ ok: false, error: 'not_found' }, 404)

    let work: ReturnType<Route>
    let letters = 0
    try {
      const body = await request.json<Body>()
      if (typeof body !== 'object' || body === null || Array.isArray(body))
        throw new BadRequest('JSON expected')
      work = route(body, env)
      // A photo is paid by its size in pixels, not by its letters.
      letters = JSON.stringify({ ...body, image: '' }).length
      if (letters > MOST_LETTERS) throw new BadRequest('Too much text')
    } catch (error) {
      const detail = error instanceof BadRequest ? error.message : 'JSON expected'
      return json({ ok: false, error: 'bad_request', detail }, 400)
    }

    const pass = await enter(env, request, pathname, letters)
    if (!pass) return json({ ok: false, error: 'limit' }, 429)

    const claude: Claude = { key: env.ANTHROPIC_API_KEY, spent: 0, unknown: false }
    const answer = async (): Promise<Body> => {
      try {
        const result = await work(claude)
        return { ok: true, ...result, microUsd: Math.round(claude.spent) }
      } catch (error) {
        if (error instanceof AgentError) return { ok: false, error: error.code }
        console.error(pathname, error)
        return { ok: false, error: 'failed' }
      } finally {
        await settle(env, pass, claude)
      }
    }
    const working = answer()
    // If the student closes the app, the call still gets counted.
    ctx.waitUntil(working)
    return patient(working)
  },
} satisfies ExportedHandler<Env>
