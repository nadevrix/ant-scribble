// Whatever comes from a file or from the disk is rebuilt field by field. A damaged or invented copy can lose
// something, but it cannot leave the app unable to open.
import { isDay, readTime } from './dates.ts'
import type {
  Comparison,
  Event,
  Exercise,
  Folder,
  Kind,
  Note,
  Solution,
  Step,
  Subject,
  Work,
} from './types.ts'

type Raw = Record<string, unknown>
export const isRaw = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x)

const text = (x: unknown, most = 60_000) => (typeof x === 'string' ? x.slice(0, most) : '')
const number = (x: unknown, or: number) => (typeof x === 'number' && Number.isFinite(x) ? x : or)
const one = <T extends string>(x: unknown, options: readonly T[], or: T) =>
  options.includes(x as T) ? (x as T) : or
const list = <T>(x: unknown, make: (raw: Raw) => T | null): T[] =>
  (Array.isArray(x) ? x : []).flatMap((item) => {
    const made = isRaw(item) ? make(item) : null
    return made === null ? [] : [made]
  })

const ID = /^[a-z]\d{1,9}$/
const KINDS: readonly Kind[] = ['exam', 'homework', 'project', 'reading', 'class', 'other']

/** Something that was being done when the app closed has to start again. */
const work = (x: unknown): Work => (x === 'done' || x === 'fail' ? x : 'wait')

const solution = (x: unknown): Solution | undefined =>
  isRaw(x)
    ? {
        kind: one(x.kind, ['calculated', 'explained'], 'explained'),
        needs: text(x.needs),
        steps: list(x.steps, (s) => ({ say: text(s.say), math: text(s.math) })),
        answer: text(x.answer),
        number: text(x.number),
        how: text(x.how),
        confirmed: x.confirmed === true,
      }
    : undefined

const comparison = (x: unknown): Comparison | undefined =>
  isRaw(x)
    ? {
        verdict: one(x.verdict, ['right', 'wrong', 'incomplete', 'unclear'], 'unclear'),
        line: text(x.line),
        why: text(x.why),
        fix: text(x.fix),
      }
    : undefined

const exercise = (x: Raw): Exercise => {
  const solved = solution(x.solution)
  return {
    statement: text(x.statement),
    work: text(x.work),
    answer: text(x.answer),
    state: x.state === 'done' && !solved ? 'wait' : work(x.state),
    solution: solved,
    comparison: comparison(x.comparison),
  }
}

export function noteFrom(x: unknown): Note | null {
  if (!isRaw(x) || typeof x.id !== 'string' || !ID.test(x.id)) return null
  const stages = isRaw(x.stages) ? x.stages : {}
  return {
    id: x.id,
    title: text(x.title, 300),
    body: text(x.body),
    original: text(x.original),
    changes: list(x.changes, (c) => ({ before: text(c.before, 300), after: text(c.after, 300) })),
    exercises: list(x.exercises, exercise),
    subject: text(x.subject, 120),
    topic: text(x.topic, 120),
    level: Math.min(5, Math.max(1, Math.round(number(x.level, 1)))),
    line: text(x.line, 300),
    created: number(x.created, 0),
    opened: number(x.opened, 0),
    stages: { read: work(stages.read), polish: work(stages.polish), file: work(stages.file) },
    problem: text(x.problem, 500),
    wish: text(x.wish, 300),
    hasPhoto: x.hasPhoto === true,
    typed: text(x.typed),
    edited: x.edited === true,
  }
}

const step = (x: Raw): Step => ({
  text: text(x.text, 300),
  minutes: Math.min(60, Math.max(1, number(x.minutes, 5))),
  note: text(x.note, 12),
  done: x.done === true,
})

export function eventFrom(x: unknown): Event | null {
  if (!isRaw(x) || typeof x.id !== 'string' || !ID.test(x.id)) return null
  const day = (value: unknown) => (typeof value === 'string' && isDay(value) ? value : '')
  return {
    id: x.id,
    title: text(x.title, 300),
    subject: text(x.subject, 120),
    kind: one(x.kind, KINDS, 'other'),
    date: day(x.date),
    guess: day(x.guess),
    time: readTime(text(x.time, 10)),
    written: text(x.written, 300),
    note: text(x.note, 12),
    done: x.done === true,
    steps: list(x.steps, step),
  }
}

export const eventsFrom = (x: unknown): Event[] => list(x, eventFrom)

export const foldersFrom = (x: unknown): Folder[] =>
  list(x, (f) => (text(f.subject) ? { subject: text(f.subject, 120), topic: text(f.topic, 120) } : null))

export const subjectsFrom = (x: unknown): Subject[] =>
  list(x, (s) =>
    text(s.name)
      ? {
          name: text(s.name, 120),
          max: Math.max(1, number(s.max, 100)),
          pass: Math.max(0, number(s.pass, 51)),
          grades: list(s.grades, (g) => ({
            id: text(g.id, 12),
            name: text(g.name, 120),
            score: number(g.score, 0),
            weight: Math.min(100, Math.max(0, number(g.weight, 0))),
          })),
        }
      : null,
  )
