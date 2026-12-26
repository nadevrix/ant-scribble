// The boss. It is code, not an AI: it decides which ant works, on what and when. At most two work at once, so the
// phone stays cool, and the teacher never waits for them because she does not go through this line.
import { dayOf, daysUntil } from '../core/dates.ts'
import { mapOf } from '../core/map.ts'
import { packPage, unpackPage } from '../core/markdown.ts'
import type { Event, Exercise, Note, Stage } from '../core/types.ts'
import { t } from '../words'
import * as disk from './disk'
import { refreshPlan } from './pass'
import {
  call,
  type PageReply,
  type PlaceReply,
  type PolishReply,
  ServerError,
  type SolveReply,
} from './server'
import { addFolder, changeNote, get, newId, type Pause, saved, say, set, useStore } from './store'

const AT_ONCE = 2
const TRIES = 2
const tries = new Map<string, number>()
let working = 0
let timer: ReturnType<typeof setTimeout> | undefined

interface Job {
  id: string
  note: string
  run: () => Promise<void>
  mark: (state: 'run' | 'wait' | 'fail', problem?: string) => void
}

/** A page enters the anthill. Photos are kept only until the organizer has read them. */
export async function addPage(page: { photo?: string; text?: string; wish?: string }): Promise<string> {
  const id = newId('n')
  if (page.photo) await disk.write(`photo:${id}`, page.photo)
  const note: Note = {
    id,
    title: '',
    body: '',
    original: '',
    changes: [],
    exercises: [],
    subject: '',
    topic: '',
    level: 1,
    line: '',
    created: Date.now(),
    opened: 0,
    stages: { read: 'wait', polish: 'wait', file: 'wait' },
    problem: '',
    wish: page.wish ?? '',
    hasPhoto: Boolean(page.photo),
    typed: page.text ?? '',
    edited: false,
  }
  set((s) => ({ notes: { ...s.notes, [id]: note } }))
  return id
}

function stageJob(note: Note, stage: Stage, run: () => Promise<void>): Job {
  return {
    id: `${note.id}:${stage}`,
    note: note.id,
    run,
    mark: (state, problem = '') =>
      changeNote(note.id, (n) => ({
        stages: { ...n.stages, [stage]: state },
        problem: problem || n.problem,
      })),
  }
}

function changeExercise(id: string, index: number, change: Partial<Exercise>) {
  changeNote(id, (n) => ({ exercises: n.exercises.map((e, i) => (i === index ? { ...e, ...change } : e)) }))
}

/** Without pages left for today, new pages wait, but the ones already read are still filed, fixed and solved. */
function* jobs(noReading: boolean): Generator<Job> {
  const notes = Object.values(get().notes).sort((a, b) => a.created - b.created)
  for (const note of notes) {
    if (!noReading && note.stages.read === 'wait') yield stageJob(note, 'read', () => read(note.id))
  }
  for (const note of notes) {
    if (note.stages.read !== 'done') continue
    if (note.stages.file === 'wait') yield stageJob(note, 'file', () => file(note.id))
    if (note.stages.polish === 'wait') yield stageJob(note, 'polish', () => polish(note.id))
    for (let i = 0; i < note.exercises.length; i++) {
      if (note.exercises[i].state !== 'wait') continue
      yield {
        id: `${note.id}:${i}`,
        note: note.id,
        run: () => solve(note.id, i),
        mark: (state) => changeExercise(note.id, i, { state }),
      }
    }
  }
}

export function startBoss() {
  useStore.subscribe((now, before) => {
    if (now.notes !== before.notes || now.pause !== before.pause) wake()
  })
  wake()
}

function wake() {
  clearTimeout(timer)
  timer = setTimeout(() => {
    const { pause } = get()
    if (pause && pause !== 'pages') return
    for (const job of jobs(pause === 'pages')) {
      if (working >= AT_ONCE) return
      start(job)
    }
  }, 30)
}

async function start(job: Job) {
  working++
  job.mark('run')
  try {
    await job.run()
    tries.delete(job.id)
  } catch (error) {
    const code = error instanceof ServerError ? error.code : 'failed'
    if (!(error instanceof ServerError)) console.warn(job.id, error)
    // A crowded server is tried again after a rest, not thirty milliseconds later.
    if (code === 'offline' || code === 'limit' || code === 'pages' || code === 'busy') {
      job.mark('wait')
      rest(code)
    } else {
      const count = (tries.get(job.id) ?? 0) + 1
      tries.set(job.id, count)
      const again = count < TRIES && code !== 'refused' && code !== 'bad_request'
      job.mark(again ? 'wait' : 'fail', again ? '' : code)
    }
  } finally {
    working--
    wake()
  }
}

/**
 * Without internet or with a crowded server it tries again in twenty seconds; out of calls or pages, in half an
 * hour or when the student asks.
 */
function rest(reason: Exclude<Pause, ''>) {
  if (get().pause) return
  set({ pause: reason })
  if (reason === 'pages') refreshPlan()
  const long = reason === 'limit' || reason === 'pages'
  setTimeout(() => get().pause === reason && set({ pause: '' }), long ? 30 * 60_000 : 20_000)
}

export const resume = () => set({ pause: '' })

export function tryAgain(id: string) {
  for (const key of [...tries.keys()]) if (key.startsWith(`${id}:`)) tries.delete(key)
  changeNote(id, (n) => ({
    problem: '',
    stages: Object.fromEntries(
      Object.entries(n.stages).map(([k, v]) => [k, v === 'fail' ? 'wait' : v]),
    ) as Note['stages'],
    exercises: n.exercises.map((e) => (e.state === 'fail' ? { ...e, state: 'wait' as const } : e)),
  }))
  resume()
}

async function read(id: string) {
  const note = get().notes[id]
  const photo = note.hasPhoto ? await disk.read(`photo:${id}`) : null
  if (note.hasPhoto && !photo) throw new ServerError('bad_request')
  const { page } = await call<PageReply>('read', {
    ...(photo ? { image: photo, mime: 'image/jpeg' } : { text: note.typed }),
    // "Friday" means the Friday after the page was added, even if it is read days later.
    today: dayOf(new Date(note.created)),
  })
  // Deleted while it was being read: nothing of it goes to the calendar.
  if (!get().notes[id]) return
  if (!page.usable) {
    changeNote(id, (n) => ({
      title: t('unreadable'),
      problem: page.problem || 'failed',
      stages: { ...n.stages, read: 'fail' },
    }))
    return
  }
  const seen = page.events.map((event): Event => {
    const past = event.date && daysUntil(event.date) < 0
    return {
      id: newId('e'),
      title: event.title,
      subject: event.subject,
      kind: event.kind,
      date: event.sure && !past ? event.date : '',
      guess: past ? '' : event.date,
      time: event.time,
      written: event.written,
      note: id,
      done: false,
      steps: [],
    }
  })
  // Something already on the calendar is not added twice when two pages mention it.
  // Two exams of different subjects on the same day are two exams.
  const alike = (a: string, b: string) =>
    !a.trim() || !b.trim() || a.trim().toLowerCase() === b.trim().toLowerCase()
  const fresh = seen.filter(
    (e) =>
      !get().events.some(
        (o) => o.date && o.date === e.date && o.kind === e.kind && alike(o.subject, e.subject),
      ),
  )
  set((s) => ({ events: [...s.events, ...fresh] }))
  changeNote(id, (n) => ({
    title: page.title,
    body: page.body,
    original: page.body,
    exercises: page.exercises.map((e) => ({ ...e, state: 'wait' as const })),
    hasPhoto: false,
    typed: '',
    problem: '',
    stages: { ...n.stages, read: 'done' },
  }))
  // The photo goes only after the text that replaces it is on disk.
  await saved()
  await disk.remove(`photo:${id}`)
  const dated = fresh.filter((e) => e.date).length
  if (dated) say(t(dated === 1 ? 'eventFound' : 'eventsFound', { n: dated }))
}

async function file(id: string) {
  const { notes, folders } = get()
  const note = notes[id]
  if (!note) return
  const text = `${note.body}\n${note.exercises.map((e) => e.statement).join('\n')}`.trim() || note.title
  const others = Object.values(notes).filter((n) => n.id !== id)
  const { place } = await call<PlaceReply>('file', {
    title: note.title,
    text,
    map: mapOf(others, folders),
    wish: note.wish,
  })
  const known = (name: string, list: string[]) =>
    list.find((x) => x.toLowerCase() === name.trim().toLowerCase()) ?? name.trim()
  const subject = known(
    place.subject,
    folders.map((f) => f.subject),
  )
  const topic = known(
    place.topic,
    folders.filter((f) => f.subject === subject).map((f) => f.topic),
  )
  addFolder(subject, topic)
  changeNote(id, (n) => ({
    // If the student moved it in the meantime, their folder stays.
    ...(n.subject ? {} : { subject, topic }),
    level: place.level,
    line: place.line,
    stages: { ...n.stages, file: 'done' },
  }))
  set((s) => ({ events: s.events.map((e) => (e.note === id && !e.subject ? { ...e, subject } : e)) }))
}

async function polish(id: string) {
  const note = get().notes[id]
  if (!note) return
  const statements = note.exercises.map((e) => e.statement)
  const words = `${note.body} ${statements.join(' ')}`.replace(/\[\[ex:\d+\]\]/g, '').trim()
  const done = (n: Note) => ({ stages: { ...n.stages, polish: 'done' as const } })
  if (words.length < 12 || note.edited) return changeNote(id, done)
  const reply = await call<PolishReply>('polish', { text: packPage(note.body, statements) })
  const page = reply.rejected ? null : unpackPage(reply.text, statements.length)
  changeNote(id, (n) =>
    n.edited || !page
      ? done(n)
      : {
          ...done(n),
          body: page.body,
          changes: reply.changes,
          exercises: n.exercises.map((e, i) => ({ ...e, statement: page.statements[i] ?? e.statement })),
        },
  )
}

async function solve(id: string, index: number) {
  const note = get().notes[id]
  const exercise = note?.exercises[index]
  if (!exercise) return
  const { statement, work, answer } = exercise
  const { solution, comparison } = await call<SolveReply>('solve', { statement, work, answer }, 170)
  changeExercise(id, index, { solution, comparison, state: 'done' })
}
