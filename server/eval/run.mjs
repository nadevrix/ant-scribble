// Measures the engineer. We wrote the exercises and planted the mistakes. One round costs about 12 cents.
//   npx wrangler dev --port 8787 --var DEVICE_CALLS_PER_DAY:1000 --var DAILY_BUDGET_USD:4     the usual limits are too low
//   node eval/run.mjs 2                                  in another terminal; 2 = rounds
import { writeFileSync } from 'node:fs'
import { CASES } from './cases.mjs'

const SERVER = process.env.SERVER ?? 'http://localhost:8787'
const ROUNDS = Number(process.argv[2] ?? 1)
const AT_ONCE = 3

const plain = (s) => s.replace(/[\s$\\{}=]|cdot|left|right/g, '')
// A quoted line counts when it is that line, or a piece of it without its label ("polar: ...").
const sameLine = (found, line) =>
  plain(found) === plain(line) ||
  (plain(found).length > 3 && (plain(line).includes(plain(found)) || plain(found).includes(plain(line))))

async function check({ round, n, one }) {
  const started = Date.now()
  const reply = await fetch(`${SERVER}/api/solve`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-device': `eval-${round}` },
    body: JSON.stringify({
      statement: one.statement,
      work: one.work.join('\n'),
      answer: one.answer,
      lang: 'en',
    }),
  }).then((r) => r.json())
  if (reply.error === 'limit') throw new Error('The daily limit of this server was reached')
  const planted = one.wrong !== undefined
  const row = {
    round,
    n,
    topic: one.topic,
    fresh: !!one.fresh,
    expected: planted ? 'wrong' : 'right',
    verdict: reply.ok ? reply.comparison.verdict : `error: ${reply.error}`,
    line: planted ? sameLine(reply.comparison?.line ?? '', one.work[one.wrong]) : null,
    quoted: reply.comparison?.line ?? '',
    answer: reply.solution?.answer ?? '',
    confirmed: reply.solution?.confirmed ?? false,
    seconds: Math.round((Date.now() - started) / 1000),
    usd: (reply.microUsd ?? 0) / 1e6,
  }
  if (row.verdict !== row.expected || row.line === false)
    console.log(
      `${round}.${n} ${row.topic}: expected ${row.expected}, got ${row.verdict}. "${row.quoted}" | ${row.answer}`,
    )
  return row
}

const line = Array.from({ length: ROUNDS }, (_, r) =>
  CASES.map((one, i) => ({ round: r + 1, n: i + 1, one })),
).flat()
const rows = []
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let next = line.shift(); next; next = line.shift()) rows.push(await check(next))
  }),
)
rows.sort((a, b) => a.round - b.round || a.n - b.n)

const count = (list, test) => `${list.filter(test).length} of ${list.length}`
function sum(list) {
  const planted = list.filter((r) => r.expected === 'wrong')
  const clean = list.filter((r) => r.expected === 'right')
  return {
    mistakesFound: count(planted, (r) => r.verdict === 'wrong'),
    exactLine: count(planted, (r) => r.verdict === 'wrong' && r.line),
    correctAccepted: count(clean, (r) => r.verdict === 'right'),
    falseAlarms: count(clean, (r) => r.verdict === 'wrong'),
    leftUnclear: count(list, (r) => r.verdict === 'unclear'),
  }
}
const middle = rows.map((r) => r.seconds).sort((a, b) => a - b)[Math.floor(rows.length / 2)]
const summary = {
  date: new Date().toISOString().slice(0, 10),
  exercises: CASES.length,
  rounds: ROUNDS,
  all: sum(rows),
  onlyFresh: sum(rows.filter((r) => r.fresh)),
  usdPerExercise: +(rows.reduce((total, r) => total + r.usd, 0) / rows.length).toFixed(5),
  usualSeconds: middle,
}
console.log(summary)
writeFileSync(new URL('results.json', import.meta.url), `${JSON.stringify({ summary, rows }, null, 1)}\n`)
