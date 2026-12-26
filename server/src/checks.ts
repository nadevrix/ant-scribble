// Rules that code decides, never an AI. They are pure functions so they can be tested without spending a cent.

/** Python has to print these two lines itself; what the agent claims in prose does not count. */
export function readProof(printed: string[]): { result: string; ok: boolean } {
  for (const out of [...printed].reverse()) {
    const checks = [...out.matchAll(/^CHECK:\s*(True|False)\s*$/gm)]
    if (!checks.length) continue
    const result = [...out.matchAll(/^RESULT:\s*(.+)$/gm)].at(-1)?.[1]?.trim() ?? ''
    return { result, ok: checks.at(-1)?.[1] === 'True' }
  }
  return { result: '', ok: false }
}

/** Python's word on whether two answers are the same. Null when it never got to print it. */
export function readSame(printed: string[]): boolean | null {
  const said = printed.flatMap((out) => [...out.matchAll(/^SAME:\s*(True|False)\s*$/gm)]).at(-1)?.[1]
  return said ? said === 'True' : null
}

/** Turns "1,234.5", "3/4", "2.5e3" or "\frac{3}{4}" into a number. Anything with a letter left over is null. */
export function toNumber(raw: string): number | null {
  let s = raw
    .replace(/\\(?:d|t)?frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
    .replace(/\\(?:times|cdot)\s*10\^\{?(-?\d+)\}?/g, 'e$1')
    .replace(/\\approx|\\,|\\;|\\!|[$\s]/g, '')
    .replace(/^[^=]*=/, '')
    .replace(/[()]/g, '')
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '')
  else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.')
  const fraction = s.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/)
  if (fraction) {
    const bottom = Number(fraction[2])
    return bottom === 0 ? null : Number(fraction[1]) / bottom
  }
  return /^-?\d+(\.\d+)?(e-?\d+)?$/i.test(s) ? Number(s) : null
}

/** Notebooks round. Half a percent apart, or equal once rounded like the notebook did, is the same answer. */
export function sameNumber(correct: number, written: number, writtenText = ''): boolean {
  if (Math.abs(correct - written) <= Math.max(Math.abs(correct) * 0.005, 1e-9)) return true
  const decimals = writtenText.match(/[.,](\d+)\D*$/)?.[1]?.length
  return decimals !== undefined && Number(correct.toFixed(decimals)) === written
}

const KEEP = /\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\[\[ex:\d+\]\]|\[\?\]/g

/** Hides formulas and exercise marks before the spelling agent sees the text, so it cannot touch them. */
export function hideFormulas(text: string): { text: string; kept: string[] } {
  const kept: string[] = []
  return { text: text.replace(KEEP, (part) => `⟦${kept.push(part)}⟧`), kept }
}

/** Puts them back. Returns null when a mark was lost, repeated or moved: then the original text stays. */
export function restoreFormulas(text: string, kept: string[]): string | null {
  const order = [...text.matchAll(/⟦(\d+)⟧/g)].map((mark) => Number(mark[1]))
  if (order.length !== kept.length || order.some((n, i) => n !== i + 1)) return null
  return text.replace(/⟦(\d+)⟧/g, (_, n) => kept[Number(n) - 1] ?? '')
}

/** m/s2 and m/s² carry the same digits */
export const digitsOf = (text: string): string => (text.normalize('NFKC').match(/\d/g) ?? []).join('')

/** A spelling fix may not change a number, drop a formula or rewrite the note into something else. */
export function safePolish(hidden: string, polished: string, kept: string[]): string | null {
  const strip = (s: string) => s.replace(/⟦\d+⟧/g, '')
  if (digitsOf(strip(hidden)) !== digitsOf(strip(polished))) return null
  const ratio = polished.length / Math.max(hidden.length, 1)
  if (hidden.length > 60 && (ratio < 0.7 || ratio > 1.4)) return null
  const back = restoreFormulas(polished, kept)
  return back?.trim() ? back : null
}

/**
 * The words it says it fixed have to be fixed. It sometimes lists one and forgets to change it in the text, so code
 * does it. What still isn't in the text, or is a whole sentence, is not shown as a fix.
 */
export function keepPromises(
  text: string,
  changes: { before: string; after: string }[],
): { text: string; changes: { before: string; after: string }[] } {
  const word = /^[\p{L}'’-]+$/u
  const bare = (s: string) => s.trim().replace(/[.,:;]+$/, '')
  const has = (all: string, one: string) => all.split(/[^\p{L}'’-]+/u).includes(one)
  const real = []
  for (const change of changes) {
    const before = bare(change.before)
    const after = bare(change.after)
    if (before === after || !word.test(before) || !after || after.length > 40) continue
    if (word.test(after) && has(text, before) && !has(text, after))
      text = text.replace(new RegExp(`(?<![\\p{L}'’-])${before}(?![\\p{L}'’-])`, 'gu'), after)
    if (text.includes(after)) real.push({ before, after })
  }
  return { text, changes: real }
}

export type Verdict = 'right' | 'wrong' | 'incomplete' | 'unclear'

/** Telling a student they are wrong needs proof. With units or formulas, two plain numbers are not there to compare. */
export function needsProof(verdict: Verdict, correct: string, written: string): boolean {
  return verdict === 'wrong' && (toNumber(correct) === null || toNumber(written) === null)
}

/** The agent gives an opinion about the notebook; the numbers have the last word. */
export function settleVerdict(opinion: Verdict, correct: string, written: string): Verdict {
  if (!written.trim()) return 'incomplete'
  const a = toNumber(correct)
  const b = toNumber(written)
  if (a === null || b === null) return opinion
  if (sameNumber(a, b, written)) return opinion === 'wrong' ? 'unclear' : 'right'
  return opinion === 'right' ? 'unclear' : 'wrong'
}

export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const day = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value)
}
