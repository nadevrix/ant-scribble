// Makes pass codes to sell or give away.
//   node server/scripts/passes.mjs <how many> <days each> > codes.txt
// It prints the codes (keep them: they cannot be recovered) and writes passes.sql in the folder you run it from. Then:
//   npx wrangler d1 execute ant-scribble --remote --file passes.sql -c server/wrangler.jsonc
import { createHash, randomInt } from 'node:crypto'
import { writeFileSync } from 'node:fs'

const [many = '1', days = '30'] = process.argv.slice(2)
// Without 0, O, 1, I and L, which people mix up when they type.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const sql = []
for (let i = 0; i < Number(many); i++) {
  const code = Array.from({ length: 12 }, () => LETTERS[randomInt(LETTERS.length)]).join('')
  console.log(`ANT-${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`)
  const hash = createHash('sha256').update(code).digest('hex')
  sql.push(`INSERT INTO passes (code, days) VALUES ('${hash}', ${Number(days)});`)
}
writeFileSync('passes.sql', `${sql.join('\n')}\n`)
console.error(`${sql.length} codes of ${Number(days)} days. Now run passes.sql on the database.`)
