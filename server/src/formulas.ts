// Looks a formula up in Wikipedia. An early version cut the article by letters and lost half of the formulas, so
// now the agent reads only the index, picks one section, and the code hands that section over whole.
import { pickSection } from './agents/engineer.ts'

export interface Found {
  title: string
  section: string
  text: string
  url: string
}

const CLIENT = { 'User-Agent': 'StudyNotes/1.0 (student notes app)' }

async function wiki(lang: string, params: Record<string, string>) {
  const query = new URLSearchParams({ format: 'json', formatversion: '2', ...params })
  const reply = await fetch(`https://${lang}.wikipedia.org/w/api.php?${query}`, { headers: CLIENT })
  if (!reply.ok) throw new Error(`wikipedia ${reply.status}`)
  return reply.json<Record<string, any>>()
}

/** Wikitext to something readable: formulas stay complete, templates and references go. */
export function readable(wikitext: string): string {
  let text = wikitext
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>/]*\/>|<ref[\s\S]*?<\/ref>/g, '')
    .replace(/<math[^>]*>([\s\S]*?)<\/math>/g, (_, tex) => `$${tex.trim().replace(/\s+/g, ' ')}$`)
    .replace(/\{\{(?:math|mvar|nowrap)\s*\|([^{}]*)\}\}/gi, '$1')
    .replace(/\{\{(?:ecuaci[oó]n|equation|NumBlk)\s*\|[^$]*(\$[^$]*\$)[^$]*?\}\}/gi, '\n$1\n')
    .replace(/\[\[(?:File|Image|Archivo|Imagen):[^\]]*\]\]/gi, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
  // Formulas have braces of their own, so templates are removed only outside of $...$.
  text = text
    .split(/(\$[^$]*\$)/)
    .map((part) => (part.startsWith('$') ? part : part.replace(/\{\{[^{}]*\}\}/g, '')))
    .join('')
  return text
    .replace(/<[^>]+>/g, '')
    .replace(/'{2,}/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

interface Section {
  article: string
  heading: string
  wikitext: string
}

/** Only sections that have formulas make it to the index. */
export function sectionsWithFormulas(article: string, wikitext: string): Section[] {
  const parts = wikitext.split(/^(==+[^=\n].*?==+)\s*$/m)
  return parts
    .map((part, i) => ({
      article,
      heading: (parts[i - 1] ?? '').replace(/^[=\s]+|[=\s]+$/g, ''),
      wikitext: part,
    }))
    .filter((section, i) => i % 2 === 0 && /<math/i.test(section.wikitext))
}

export async function findFormula(db: D1Database, key: string, query: string, lang: string) {
  const id = `${lang}:${query.toLowerCase().replace(/\s+/g, ' ').trim()}`
  const saved = await db
    .prepare('SELECT found FROM formulas WHERE query = ?')
    .bind(id)
    .first<{ found: string }>()
  if (saved) return { found: JSON.parse(saved.found) as Found, microUsd: 0 }

  const search = await wiki(lang, { action: 'query', list: 'search', srsearch: query, srlimit: '3' })
  const sections: Section[] = []
  // One at a time, as Wikipedia asks its guests to do.
  for (const hit of (search.query?.search ?? []) as { title: string }[]) {
    const page = await wiki(lang, { action: 'parse', page: hit.title, prop: 'wikitext', redirects: '1' })
    sections.push(...sectionsWithFormulas(hit.title, String(page.parse?.wikitext ?? '')))
  }
  if (!sections.length) return { found: null, microUsd: 0 }
  const index = sections.map((s, i) => `${i}. ${s.article} > ${s.heading || '(introduction)'}`).join('\n')
  const picked = await pickSection(key, query, index)
  const section = picked.section === null ? undefined : sections[picked.section]
  if (!section) return { found: null, microUsd: picked.microUsd }
  const found: Found = {
    title: section.article,
    section: section.heading,
    text: readable(section.wikitext).slice(0, 7000),
    url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(section.article.replace(/ /g, '_'))}`,
  }
  await db
    .prepare('INSERT OR REPLACE INTO formulas (query, found) VALUES (?, ?)')
    .bind(id, JSON.stringify(found))
    .run()
  return { found, microUsd: picked.microUsd }
}
