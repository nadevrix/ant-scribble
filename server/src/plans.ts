// What is free and what is paid. Off unless PLANS is "on": while it is off the app never hears of any of this.
// A pass is bought anywhere and arrives as a code, so it works the same in the phone, the browser and the desktop
// app, without accounts: the code is tied to the random number the device made up.
import { type Env, today } from './limits.ts'

export interface Plan {
  on: boolean
  /** Pages this device may read today */
  pages: number
  used: number
  /** Last day of the pass, or empty */
  until: string
  /** Where a pass is sold, or empty */
  buy: string
  ad: { title: string; body: string; url: string } | null
}

export const deviceOf = (request: Request) =>
  (request.headers.get('x-device') ?? '').replace(/[^\w-]/g, '').slice(0, 40)

const on = (env: Env) => env.PLANS === 'on'
const pagesOf = (device: string) => `pages:${device || 'unknown'}`

async function passUntil(db: D1Database, device: string): Promise<string> {
  if (!device) return ''
  const row = await db
    .prepare('SELECT MAX(until) AS until FROM passes WHERE device = ?')
    .bind(device)
    .first<{ until: string | null }>()
  return row?.until && row.until >= today() ? row.until : ''
}

const allowance = (env: Env, until: string) =>
  Math.max(0, Number(until ? env.PASS_PAGES_PER_DAY : env.FREE_PAGES_PER_DAY) || 0)

export async function planOf(env: Env, device: string): Promise<Plan> {
  if (!on(env)) return { on: false, pages: 0, used: 0, until: '', buy: '', ad: null }
  const until = await passUntil(env.DB, device)
  const used = await env.DB.prepare('SELECT calls FROM usage WHERE day = ? AND who = ?')
    .bind(today(), pagesOf(device))
    .first<{ calls: number }>()
  // People with a pass see no ads. The others see one of ours, never a tracker of somebody else.
  const ad = until
    ? null
    : await env.DB.prepare(
        'SELECT title, body, url FROM ads WHERE active = 1 ORDER BY RANDOM() LIMIT 1',
      ).first<NonNullable<Plan['ad']>>()
  return { on: true, pages: allowance(env, until), used: used?.calls ?? 0, until, buy: env.BUY_URL ?? '', ad }
}

/** One page is one photo or text read. False when today's pages are used up. One conditional write, as in limits. */
export async function takePage(env: Env, device: string): Promise<boolean> {
  if (!on(env)) return true
  const most = allowance(env, await passUntil(env.DB, device))
  if (most < 1) return false
  const row = await env.DB.prepare(
    `INSERT INTO usage (day, who, calls, micro_usd) VALUES (?, ?, 1, 0)
     ON CONFLICT (day, who) DO UPDATE SET calls = calls + 1 WHERE calls < ? RETURNING calls`,
  )
    .bind(today(), pagesOf(device), most)
    .first()
  return !!row
}

/** A page that could not be read does not count. */
export async function returnPage(env: Env, device: string): Promise<void> {
  if (!on(env)) return
  await env.DB.prepare('UPDATE usage SET calls = MAX(0, calls - 1) WHERE day = ? AND who = ?')
    .bind(today(), pagesOf(device))
    .run()
}

/** Codes are kept scrambled: a copy of the database does not give passes away. */
export async function hashOf(code: string): Promise<string> {
  // Typed with or without the ANT- in front, it is the same code.
  const clean = code
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^ANT(?=.{12}$)/, '')
  const hashed = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clean))
  return [...new Uint8Array(hashed)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** A code works once. Its days are added after the pass the device already has. Returns the new last day. */
export async function redeem(env: Env, device: string, code: string): Promise<string | null> {
  if (!on(env) || !device || code.replace(/[^A-Za-z0-9]/g, '').length < 10) return null
  const row = await env.DB.prepare(
    `UPDATE passes SET device = ?1, used = datetime('now'),
       until = date(MAX(date('now'), COALESCE((SELECT MAX(until) FROM passes WHERE device = ?1), date('now'))),
                    '+' || days || ' days')
     WHERE code = ?2 AND device IS NULL RETURNING until`,
  )
    .bind(device, await hashOf(code))
    .first<{ until: string }>()
  return row?.until ?? null
}
