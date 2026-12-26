// A copy of everything in one file the student can keep. Without accounts, this is how notes change phones.
import { dayOf } from '../core/dates.ts'
import type { Note } from '../core/types.ts'
import * as disk from './disk'
import { openFile, saveFile } from './files'
import { EMPTY, get, type Notebook, newDevice, set } from './store'

export async function exportAll(): Promise<void> {
  const { notes, folders, events, subjects, messages, settings, counter } = get()
  const book = {
    app: 'ant-scribble',
    version: 1,
    notes,
    folders,
    events,
    subjects,
    messages,
    settings,
    counter,
  }
  await saveFile(`ant-scribble-${dayOf(new Date())}.json`, JSON.stringify(book))
}

const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x)

/** Adds the notes of the copy to the ones that are here. Returns how many came, or null if it is not one of ours. */
export async function importAll(): Promise<number | null> {
  const text = await openFile()
  if (text === null) return 0
  let book: unknown
  try {
    book = JSON.parse(text)
  } catch {
    return null
  }
  if (!isObject(book) || book.app !== 'ant-scribble' || !isObject(book.notes)) return null
  const here = get()
  const list = <T>(x: unknown) => (Array.isArray(x) ? (x as T[]) : [])
  const notes = Object.values(book.notes).filter(
    (n): n is Note =>
      isObject(n) && typeof n.id === 'string' && typeof n.body === 'string' && Array.isArray(n.exercises),
  )
  // What came from another phone may use the same ids as the notes here, so every note gets a new one.
  let counter = here.counter
  const ids = new Map(notes.map((n) => [n.id, `n${++counter}`]))
  const events = list<Notebook['events'][number]>(book.events).map((e) => ({
    ...e,
    id: `e${++counter}`,
    note: ids.get(e.note) ?? '',
    steps: list<Notebook['events'][number]['steps'][number]>(e.steps).map((s) => ({
      ...s,
      note: ids.get(s.note) ?? '',
    })),
  }))
  const names = new Set(here.subjects.map((s) => s.name))
  set({
    counter,
    notes: {
      ...here.notes,
      ...Object.fromEntries(notes.map((n) => [ids.get(n.id), { ...n, id: ids.get(n.id)! }])),
    },
    folders: [...here.folders, ...list<Notebook['folders'][number]>(book.folders)].filter(
      (f, i, all) => all.findIndex((g) => g.subject === f.subject && g.topic === f.topic) === i,
    ),
    events: [...here.events, ...events],
    subjects: [
      ...here.subjects,
      ...list<Notebook['subjects'][number]>(book.subjects).filter((s) => !names.has(s.name)),
    ],
  })
  return notes.length
}

export async function eraseAll(): Promise<void> {
  const { settings } = get()
  set({
    ...EMPTY,
    device: newDevice(),
    settings: { ...EMPTY.settings, lang: settings.lang, still: settings.still },
  })
  // Photos that were still waiting in line
  for (const key of await disk.keys()) if (key.startsWith('photo:')) await disk.remove(key)
}
