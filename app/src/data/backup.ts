// A copy of everything in one file the student can keep. Without accounts, this is how notes change phones.
import { dayOf } from '../core/dates.ts'
import { eventsFrom, foldersFrom, isRaw, noteFrom, subjectsFrom } from '../core/repair.ts'
import type { Note } from '../core/types.ts'
import * as disk from './disk'
import { openFile, saveFile } from './files'
import { EMPTY, get, set } from './store'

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

/** Photos do not travel in the copy, so a page that was still waiting to be read cannot be. */
const arrived = (note: Note, id: string): Note =>
  note.hasPhoto && note.stages.read !== 'done'
    ? { ...note, id, problem: 'bad_request', stages: { ...note.stages, read: 'fail' } }
    : { ...note, id }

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
  if (!isRaw(book) || book.app !== 'ant-scribble' || !isRaw(book.notes)) return null
  const here = get()
  const notes = Object.values(book.notes).flatMap((raw) => noteFrom(raw) ?? [])
  // What came from another phone may use the same ids as the notes here, so every note gets a new one.
  let counter = here.counter
  const ids = new Map(notes.map((n) => [n.id, `n${++counter}`]))
  const events = eventsFrom(book.events).map((e) => ({
    ...e,
    id: `e${++counter}`,
    note: ids.get(e.note) ?? '',
    steps: e.steps.map((s) => ({ ...s, note: ids.get(s.note) ?? '' })),
  }))
  const names = new Set(here.subjects.map((s) => s.name))
  set({
    counter,
    notes: {
      ...here.notes,
      ...Object.fromEntries(notes.map((n) => [ids.get(n.id), arrived(n, ids.get(n.id)!)])),
    },
    folders: [...here.folders, ...foldersFrom(book.folders)].filter(
      (f, i, all) => all.findIndex((g) => g.subject === f.subject && g.topic === f.topic) === i,
    ),
    events: [...here.events, ...events],
    subjects: [...here.subjects, ...subjectsFrom(book.subjects).filter((s) => !names.has(s.name))],
  })
  return notes.length
}

export async function eraseAll(): Promise<void> {
  const { settings, device, counter } = get()
  set({
    ...EMPTY,
    // The pass is tied to this number, and a job still running must not land on a new note with an old id.
    device,
    counter,
    settings: { ...EMPTY.settings, lang: settings.lang, still: settings.still },
  })
  // Photos that were still waiting in line
  for (const key of await disk.keys()) if (key.startsWith('photo:')) await disk.remove(key)
}
