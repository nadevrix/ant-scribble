// The map: one line per note. It is all the ants know about the notebook before opening something, and code keeps
// it, so it is never out of date.
import { daysUntil } from './dates.ts'
import { byDate, open } from './order.ts'
import type { Event, Note } from './types.ts'

const alphabetical = (a: string, b: string) =>
  a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true })

export interface Shelf {
  subject: string
  topics: { topic: string; notes: Note[] }[]
}

/** Folders in alphabetical order; inside a topic, from the easiest note to the hardest. */
export function shelves(notes: Note[], folders: { subject: string; topic: string }[] = []): Shelf[] {
  const shelf = new Map<string, Map<string, Note[]>>()
  for (const { subject, topic } of folders) {
    if (!shelf.has(subject)) shelf.set(subject, new Map())
    if (topic && !shelf.get(subject)!.has(topic)) shelf.get(subject)!.set(topic, [])
  }
  for (const note of notes) {
    if (!shelf.has(note.subject)) shelf.set(note.subject, new Map())
    const topics = shelf.get(note.subject)!
    if (!topics.has(note.topic)) topics.set(note.topic, [])
    topics.get(note.topic)!.push(note)
  }
  return [...shelf]
    .sort(([a], [b]) => alphabetical(a, b))
    .map(([subject, topics]) => ({
      subject,
      topics: [...topics]
        .sort(([a], [b]) => alphabetical(a, b))
        .map(([topic, list]) => ({
          topic,
          notes: list.sort((a, b) => a.level - b.level || a.created - b.created),
        })),
    }))
}

/** The server takes 40,000 letters of map. A bigger notebook sends whole lines up to here. */
const MOST = 36_000

export function mapOf(notes: Note[], folders: { subject: string; topic: string }[] = []): string {
  const whole = wholeMap(notes, folders)
  if (whole.length <= MOST) return whole
  const cut = whole.slice(0, MOST)
  return `${cut.slice(0, cut.lastIndexOf('\n'))}\n(more notes not shown: search for them)`
}

function wholeMap(notes: Note[], folders: { subject: string; topic: string }[]): string {
  const filed = notes.filter((note) => note.subject)
  return shelves(filed, folders)
    .map(({ subject, topics }) => {
      const inside = topics.map(
        ({ topic, notes: list }) =>
          `  ${topic || '(no topic)'}\n${list.map((n) => `    (${n.id}) L${n.level} ${n.line || n.title}${mistakes(n)}`).join('\n')}`,
      )
      return `${subject}\n${inside.join('\n')}`
    })
    .join('\n')
}

function mistakes(note: Note): string {
  const wrong = note.exercises.filter((e) => e.comparison?.verdict === 'wrong').length
  return wrong ? ` [${wrong} notebook mistake${wrong > 1 ? 's' : ''} corrected]` : ''
}

export function agendaOf(events: Event[], now = new Date()): string {
  return open(events, now)
    .sort(byDate)
    .slice(0, 20)
    .map(
      (e) =>
        `${e.date}${e.time ? ` ${e.time}` : ''} ${e.kind}: ${e.title}${e.subject ? ` (${e.subject})` : ''}, in ${daysUntil(e.date, now)} days`,
    )
    .join('\n')
}

/** A note as an agent reads it: with what Python confirmed next to each exercise. */
export function noteForAgents(note: Note): string {
  const body = note.body.replace(/\[\[ex:(\d+)\]\]/g, (_, n) => {
    const e = note.exercises[Number(n) - 1]
    if (!e) return ''
    const lines = [`EXERCISE ${n}: ${e.statement}`]
    if (e.work || e.answer) lines.push(`In the notebook: ${e.work}\nNotebook answer: ${e.answer || '(none)'}`)
    if (e.solution?.confirmed || e.solution?.kind === 'explained') {
      lines.push(
        `Checked solution: ${e.solution.steps.map((s) => `${s.say} ${s.math}`).join(' | ')}\nAnswer: ${e.solution.answer}`,
      )
    } else if (e.solution) lines.push('Not confirmed.')
    if (e.comparison?.verdict === 'wrong')
      lines.push(`The notebook is WRONG at "${e.comparison.line}": ${e.comparison.why}`)
    return lines.join('\n')
  })
  return `# ${note.title}\n${body}`.slice(0, 14_000)
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** Search without accents or capitals. Titles and folders weigh more than the text. */
export function search(notes: Note[], words: string): Note[] {
  const wanted = plain(words)
    .split(/\s+/)
    .filter((w) => w.length > 1)
  if (!wanted.length) return []
  return notes
    .map((note) => {
      const head = plain(`${note.title} ${note.subject} ${note.topic} ${note.line}`)
      const body = plain(`${note.body} ${note.exercises.map((e) => e.statement).join(' ')}`)
      const score = wanted.reduce(
        (sum, w) => sum + (head.includes(w) ? 3 : 0) + (body.includes(w) ? 1 : 0),
        0,
      )
      return { note, score }
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ note }) => note)
}
