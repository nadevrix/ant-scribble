// Keeps the key from being drained: calls per device, calls per network and one daily budget for everybody.
// Every check is a single conditional write, so many requests at once cannot slip past a limit together.
import type { Claude } from './claude.ts'

export interface Env {
  DB: D1Database
  ASSETS: Fetcher
  ANTHROPIC_API_KEY: string
  DAILY_BUDGET_USD: string
  DEVICE_CALLS_PER_DAY: string
  /** "on" turns on the daily pages, the passes and our own ads. See plans.ts */
  PLANS?: string
  FREE_PAGES_PER_DAY?: string
  PASS_PAGES_PER_DAY?: string
  BUY_URL?: string
}

const EVERYBODY = 'all'
/**
 * Micro-dollars set aside before each call: the most it could cost if everything went wrong, retries included.
 * What was not used goes back when it ends. If it never gets to end, the whole amount stays counted.
 */
const RESERVE: Record<string, number> = { '/api/solve': 60_000, '/api/report': 0 }
const USUAL = 8000
/** The highest price of one letter sent: as if every letter were a token written to the cache. */
const PER_LETTER = 0.125
/** One network may use up to this part of the day's money, so nobody can take the ants away from the rest. */
const SHARE = 0.25

export const today = () => new Date().toISOString().slice(0, 10)

let salt = { day: '', key: '' }

/** A random key per day. Yesterday's key and counters are deleted, so old addresses cannot be worked out. */
async function saltOf(db: D1Database, day: string): Promise<string> {
  if (salt.day === day) return salt.key
  const fresh = crypto.randomUUID()
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO salts (day, key) VALUES (?, ?)').bind(day, fresh),
    db.prepare('DELETE FROM salts WHERE day < ?').bind(day),
    db.prepare('DELETE FROM usage WHERE day < ?').bind(day),
  ])
  const row = await db.prepare('SELECT key FROM salts WHERE day = ?').bind(day).first<{ key: string }>()
  salt = { day, key: row?.key ?? fresh }
  return salt.key
}

/** One home has a whole block of IPv6 addresses, so only the part that names the network counts. */
export function networkOf(address: string): string {
  if (!address.includes(':')) return address
  const [head = '', tail] = address.toLowerCase().split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length)
  const groups = [...left, ...Array<string>(zeros).fill('0'), ...right]
  return groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ''))
    .join(':')
}

async function scramble(key: string, address: string): Promise<string> {
  const text = new TextEncoder()
  const secret = await crypto.subtle.importKey(
    'raw',
    text.encode(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signed = await crypto.subtle.sign('HMAC', secret, text.encode(networkOf(address)))
  return [...new Uint8Array(signed).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export interface Pass {
  day: string
  reserved: number
  who: string[]
}

/** Counts the call and sets money aside before it is made. Returns null when somebody ran out for today. */
export async function enter(
  env: Env,
  request: Request,
  route: string,
  letters: number,
): Promise<Pass | null> {
  const day = today()
  const reserved = route === '/api/report' ? 0 : (RESERVE[route] ?? USUAL) + letters * PER_LETTER
  const key = await saltOf(env.DB, day)
  const device = (request.headers.get('x-device') ?? '').replace(/[^\w-]/g, '').slice(0, 40) || 'unknown'
  const perDevice = Number(env.DEVICE_CALLS_PER_DAY)
  const budget = Number(env.DAILY_BUDGET_USD) * 1e6
  const net = `net:${await scramble(key, request.headers.get('cf-connecting-ip') ?? 'local')}`
  // The network goes first: the device number can be made up, and a blocked network must not fill the table with
  // invented devices. A classroom shares one network, so it gets room for several.
  const limits: [who: string, calls: number, money: number][] = [
    [net, perDevice * 6, budget * SHARE],
    [`dev:${device}`, perDevice, budget * SHARE],
    [EVERYBODY, 1e9, budget],
  ]
  const passed: string[] = []
  for (const [who, calls, money] of limits) {
    // The first row of the day has nothing to conflict with, so its amount is checked here.
    const row =
      reserved <= money &&
      (await env.DB.prepare(
        `INSERT INTO usage (day, who, calls, micro_usd) VALUES (?, ?, 1, ?)
         ON CONFLICT (day, who) DO UPDATE SET calls = calls + 1, micro_usd = micro_usd + excluded.micro_usd
         WHERE calls < ? AND micro_usd + excluded.micro_usd <= ? RETURNING calls`,
      )
        .bind(day, who, reserved, calls, money)
        .first())
    if (!row) {
      // Whoever let it through gets its money back: a rejected call costs nothing.
      if (passed.length) await change(env.DB, day, passed, -reserved)
      return null
    }
    passed.push(who)
  }
  return { day, reserved, who: passed }
}

const change = (db: D1Database, day: string, who: string[], amount: number) =>
  db.batch(
    who.map((name) =>
      db
        .prepare('UPDATE usage SET micro_usd = MAX(0, micro_usd + ?) WHERE day = ? AND who = ?')
        .bind(amount, day, name),
    ),
  )

/** Changes the money set aside for what it really cost. */
export async function settle(env: Env, pass: Pass, claude: Claude): Promise<void> {
  const cost = claude.unknown ? Math.max(claude.spent, pass.reserved) : claude.spent
  await change(env.DB, pass.day, pass.who, cost - pass.reserved)
}
