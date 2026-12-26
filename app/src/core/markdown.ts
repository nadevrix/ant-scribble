// Notes and answers are Markdown with LaTeX. This turns them into HTML. Everything is escaped before a single tag
// is added, so nothing written in a note or by an AI can become code.
import katex from 'katex'

export const safe = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function math(tex: string, display = false): string {
  try {
    return katex.renderToString(tex, {
      displayMode: display,
      throwOnError: true,
      strict: false,
      output: 'html',
    })
  } catch {
    // Shown as written: better a raw formula than a red error in the middle of a lesson.
    return `<code>${safe(tex)}</code>`
  }
}

/** Letters that go together in a formula without being a word */
const NOT_WORDS = /^(d[a-df-z]|uv|xy|ab|sin|cos|tan|sen|log|ln|exp|lim|max|min|mod|gcd|mcd)$/i

/** What people type when there is no key for the sign */
const typed = (text: string) =>
  text
    .replace(/\]\s*(?:de|from)\s+(-?[\w.]+)\s+(?:a|to)\s+(-?[\w.]+)/gi, ']_{$1}^{$2}')
    .replace(/=>/g, '\\Rightarrow ')
    .replace(/<?->/g, '\\to ')
    .replace(/<=/g, '\\le ')
    .replace(/>=/g, '\\ge ')
    .replace(/\s*\*\s*/g, ' \\cdot ')

/** Short pieces where the model writes LaTeX without $ signs. A line with real words stays text. */
export function maybeMath(text: string, display = false): string {
  if (!text.trim()) return ''
  if (text.includes('$')) return inline(text)
  const bare = typed(text).replace(/\\(?:text|mathrm|operatorname)\{[^}]*\}|\\[a-z]+/gi, '')
  const words = (bare.match(/\p{L}{2,}/gu) ?? []).filter((word) => !NOT_WORDS.test(word))
  const looks = /[\\^_=<>+*/]|\d/.test(text)
  return looks && !words.length ? math(typed(text), display) : inline(text)
}

export interface Marks {
  exercise?: (n: number) => string
  note?: (id: string) => string
}

export function inline(text: string, marks: Marks = {}): string {
  const kept: string[] = []
  const keep = (html: string) => `\uE000${kept.push(html) - 1}\uE001`
  let out = text
    .replace(/[\uE000\uE001]/g, '')
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => keep(math(tex, true)))
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, tex) => keep(math(tex, true)))
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, tex) => keep(math(tex)))
    .replace(/\$([^$\n]+?)\$/g, (_, tex) => keep(math(tex)))
    .replace(/`([^`\n]+)`/g, (_, code) => keep(`<code>${safe(code)}</code>`))
    .replace(/\[\[note:(\w+)\]\]/g, (_, id) => keep(marks.note?.(id) ?? ''))
    .replace(/\[\[ex:(\d+)\]\]/g, (_, n) => keep(marks.exercise?.(Number(n)) ?? ''))
    .replace(/\{\{([^{}\n]+)\}\}/g, (_, word) => keep(`<span class="guess">${safe(word)}</span>`))
    .replace(/\[\?\]/g, () => keep('<mark class="unread">?</mark>'))
  out = safe(out)
    .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
    .replace(/__([^_\n]+)__/g, '<b>$1</b>')
    .replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<i>$2</i>')
    // x^2 in the middle of a sentence, without the $ signs a formula should have
    .replace(
      /([\p{L}\d)\]])\^(?:\{([^{}]+)\}|(-?[\p{L}\d]+))/gu,
      (_, base, long, one) => `${base}<sup>${long ?? one}</sup>`,
    )
  return out.replace(/\uE000(\d+)\uE001/g, (_, n) => kept[Number(n)])
}

export function toHtml(text: string, marks: Marks = {}): string {
  // Formulas on several lines must not be split by the line reader below.
  const lines = text
    .replace(/\r/g, '')
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => `$$${tex.replace(/\s*\n\s*/g, ' ')}$$`)
    .split('\n')
  const html: string[] = []
  let paragraph: string[] = []
  let list: { tag: 'ul' | 'ol'; items: string[] } | null = null
  const flush = () => {
    if (paragraph.length) html.push(`<p>${paragraph.map((l) => inline(l, marks)).join('<br>')}</p>`)
    if (list)
      html.push(
        `<${list.tag}>${list.items.map((i) => `<li>${inline(i, marks)}</li>`).join('')}</${list.tag}>`,
      )
    paragraph = []
    list = null
  }
  for (const line of lines) {
    const heading = line.match(/^\s*(#{1,4})\s+(.+)$/)
    const item = line.match(/^\s*(?:([-*•])|(\d+)[.)])\s+(.+)$/)
    const exercise = line.match(/^\s*\[\[ex:(\d+)\]\]\s*$/)
    if (!line.trim()) flush()
    else if (exercise) {
      flush()
      html.push(marks.exercise?.(Number(exercise[1])) ?? '')
    } else if (heading) {
      flush()
      html.push(`<h${heading[1].length + 1}>${inline(heading[2], marks)}</h${heading[1].length + 1}>`)
    } else if (item) {
      const tag = item[1] ? 'ul' : 'ol'
      if (paragraph.length || (list && list.tag !== tag)) flush()
      list ??= { tag, items: [] }
      list.items.push(item[3])
    } else {
      if (list) flush()
      paragraph.push(line)
    }
  }
  flush()
  return html.join('\n')
}

/**
 * The spelling ant gets the page and its exercises in one text, so it is one call. The marks are protected: if one
 * is missing when it comes back, nothing is changed.
 */
export function packPage(body: string, statements: string[]): string {
  return [
    body,
    ...(statements.length ? ['[[ex:0]]'] : []),
    ...statements.map((s, i) => `[[ex:${i + 1}]] ${s}`),
  ].join('\n\n')
}

export function unpackPage(text: string, count: number): { body: string; statements: string[] } | null {
  if (!count) return { body: text, statements: [] }
  const [body, tail, more] = text.split('[[ex:0]]')
  if (tail === undefined || more !== undefined) return null
  const statements = tail
    .split(/\[\[ex:\d+\]\]/)
    .slice(1)
    .map((s) => s.trim())
  return statements.length === count && statements.every(Boolean) ? { body: body.trim(), statements } : null
}
