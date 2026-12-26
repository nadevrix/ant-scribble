// Keeps the key from being drained: calls per device, calls per network and one daily budget for everybody.
export interface Env {
  DB: D1Database
  ANTHROPIC_API_KEY: string
  DAILY_BUDGET_USD: string
  DEVICE_CALLS_PER_DAY: string
}

const EVERYBODY = 'all'

export const today = () => new Date().toISOString().slice(0, 10)

/** The address is mixed with the day and cut short: enough to count, useless to find anyone. */
async function network(request: Request, day: string): Promise<string> {
  const address = request.headers.get('cf-connecting-ip') ?? 'local'
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${day}|ant-scribble|${address}`),
  )
  return `net:${[...new Uint8Array(bytes).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('')}`
}

export interface Pass {
  day: string
  who: string[]
}

/** Counts the call before it is made. Returns null when somebody ran out for today. */
export async function enter(env: Env, request: Request): Promise<Pass | null> {
  const day = today()
  const device = (request.headers.get('x-device') ?? '').replace(/[^\w-]/g, '').slice(0, 40) || 'unknown'
  const who = [`dev:${device}`, await network(request, day)]
  const perDevice = Number(env.DEVICE_CALLS_PER_DAY)
  const rows = await env.DB.prepare(
    'SELECT who, calls, micro_usd FROM usage WHERE day = ? AND who IN (?, ?, ?)',
  )
    .bind(day, ...who, EVERYBODY)
    .all<{ who: string; calls: number; micro_usd: number }>()
  for (const row of rows.results) {
    if (row.who === EVERYBODY && row.micro_usd >= Number(env.DAILY_BUDGET_USD) * 1e6) return null
    if (row.who === who[0] && row.calls >= perDevice) return null
    // A classroom can share one network, so it gets room for several devices.
    if (row.who === who[1] && row.calls >= perDevice * 6) return null
  }
  const add = env.DB.prepare(
    'INSERT INTO usage (day, who, calls) VALUES (?, ?, 1) ON CONFLICT (day, who) DO UPDATE SET calls = calls + 1',
  )
  await env.DB.batch([...who, EVERYBODY].map((name) => add.bind(day, name)))
  return { day, who }
}

export async function charge(env: Env, pass: Pass, microUsd: number): Promise<void> {
  if (!microUsd) return
  const add = env.DB.prepare('UPDATE usage SET micro_usd = micro_usd + ? WHERE day = ? AND who = ?')
  await env.DB.batch([...pass.who, EVERYBODY].map((name) => add.bind(microUsd, pass.day, name)))
}
