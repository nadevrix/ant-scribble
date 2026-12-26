// The notebook in memory. Screens read from here; every change is written to disk a moment later.
import { create } from 'zustand'
import { eventsFrom, foldersFrom, noteFrom, subjectsFrom } from '../core/repair.ts'
import type { Event, Folder, Message, Note, Settings, Subject } from '../core/types.ts'
import * as disk from './disk'

export interface Notebook {
  notes: Record<string, Note>
  folders: Folder[]
  events: Event[]
  subjects: Subject[]
  messages: Message[]
  settings: Settings
  counter: number
  device: string
}

interface Bubble {
  id: number
  text: string
  undo?: () => void
}

interface State extends Notebook {
  ready: boolean
  bubble: Bubble | null
  /** Why the ants stopped, if they did */
  pause: '' | 'offline' | 'limit'
  /** A question that comes from a note. It lives here and not in the address, so a link cannot ask for anyone. */
  asking: { note: string; text: string } | null
}

export const EMPTY: Notebook = {
  notes: {},
  folders: [],
  events: [],
  subjects: [],
  messages: [],
  settings: {
    lang: '',
    remind: 'next',
    quietFrom: 22,
    quietTo: 7,
    max: 100,
    pass: 51,
    still: false,
    welcomed: false,
    asked: false,
  },
  counter: 0,
  device: '',
}

export const useStore = create<State>(() => ({
  ...EMPTY,
  ready: false,
  bubble: null,
  pause: '',
  asking: null,
}))
export const { getState: get, setState: set } = useStore

const PARTS = ['folders', 'events', 'subjects', 'messages', 'settings', 'counter', 'device'] as const

/** A random number, not tied to the phone or to a person. The server only uses it to count calls. */
export const newDevice = () =>
  Array.from({ length: 24 }, () => Math.floor(Math.random() * 36).toString(36)).join('')

export async function load(): Promise<void> {
  const book: Notebook = { ...EMPTY }
  const keys = await disk.keys()
  for (const key of keys) {
    try {
      if (key.startsWith('note:')) {
        const note = noteFrom(JSON.parse((await disk.read(key))!))
        if (note) book.notes = { ...book.notes, [note.id]: note }
      } else if ((PARTS as readonly string[]).includes(key)) {
        Object.assign(book, { [key]: JSON.parse((await disk.read(key))!) })
      }
    } catch (error) {
      // One damaged note must not take the others with it.
      console.warn('could not read', key, error)
    }
  }
  book.settings = { ...EMPTY.settings, ...book.settings }
  book.device ||= newDevice()
  for (const key of keys) if (key.startsWith('photo:') && !book.notes[key.slice(6)]) await disk.remove(key)
  book.folders = foldersFrom(book.folders)
  book.events = eventsFrom(book.events)
  book.subjects = subjectsFrom(book.subjects)
  book.messages = (Array.isArray(book.messages) ? book.messages : []).filter(
    (m) => typeof m?.text === 'string' && Array.isArray(m.uses),
  )
  set({ ...book, ready: true })
  save(EMPTY, book)
  useStore.subscribe((now, before) => save(before, now))
}

let line: Promise<unknown> = Promise.resolve()

function save(before: Notebook, now: Notebook) {
  const jobs: (() => Promise<void>)[] = []
  for (const part of PARTS) {
    if (before[part] !== now[part]) jobs.push(() => disk.write(part, JSON.stringify(now[part])))
  }
  if (before.notes !== now.notes) {
    for (const id of Object.keys(now.notes)) {
      if (before.notes[id] !== now.notes[id])
        jobs.push(() => disk.write(`note:${id}`, JSON.stringify(now.notes[id])))
    }
    for (const id of Object.keys(before.notes)) if (!now.notes[id]) jobs.push(() => disk.remove(`note:${id}`))
  }
  // One after another, so an old version never lands on top of a new one.
  for (const job of jobs) line = line.then(job).catch((error) => console.warn('could not save', error))
}

export function newId(letter: string): string {
  const counter = get().counter + 1
  set({ counter })
  return `${letter}${counter}`
}

export function changeNote(id: string, change: Partial<Note> | ((note: Note) => Partial<Note>)) {
  const note = get().notes[id]
  if (!note) return
  const next = { ...note, ...(typeof change === 'function' ? change(note) : change) }
  set((s) => ({ notes: { ...s.notes, [id]: next } }))
}

export function changeEvent(id: string, change: Partial<Event>) {
  set((s) => ({ events: s.events.map((e) => (e.id === id ? { ...e, ...change } : e)) }))
}

export const changeSettings = (change: Partial<Settings>) =>
  set((s) => ({ settings: { ...s.settings, ...change } }))

let bubbles = 0
export function say(text: string, undo?: () => void) {
  const id = ++bubbles
  set({ bubble: { id, text, undo } })
  setTimeout(() => get().bubble?.id === id && set({ bubble: null }), undo ? 8000 : 4000)
}

/** Does something and offers to take it back. States never change in place, so going back is putting the old one. */
export function undoable(text: string, action: () => void) {
  const { notes, folders, events, subjects } = get()
  action()
  say(text, () => set({ notes, folders, events, subjects, bubble: null }))
}

export function moveNotes(ids: string[], subject: string, topic: string) {
  set((s) => {
    const notes = { ...s.notes }
    for (const id of ids) if (notes[id]) notes[id] = { ...notes[id], subject, topic }
    return { notes }
  })
  addFolder(subject, topic)
}

export function removeNotes(ids: string[]) {
  set((s) => ({ notes: Object.fromEntries(Object.entries(s.notes).filter(([id]) => !ids.includes(id))) }))
}

export function addFolder(subject: string, topic = '') {
  if (!subject) return
  set((s) =>
    s.folders.some((f) => f.subject === subject && f.topic === topic)
      ? s
      : { folders: [...s.folders, { subject, topic }] },
  )
}

/** Renames a folder everywhere. With a name that exists, both folders become one. */
export function renameFolder(subject: string, topic: string, name: string) {
  const match = (f: { subject: string; topic: string }) =>
    f.subject === subject && (!topic || f.topic === topic)
  const change = <T extends { subject: string; topic: string }>(f: T): T =>
    match(f) ? { ...f, ...(topic ? { topic: name } : { subject: name }) } : f
  set((s) => ({
    notes: Object.fromEntries(Object.entries(s.notes).map(([id, note]) => [id, change(note)])),
    folders: s.folders
      .map(change)
      .filter((f, i, all) => all.findIndex((g) => g.subject === f.subject && g.topic === f.topic) === i),
    ...(topic
      ? {}
      : {
          events: s.events.map((e) => (e.subject === subject ? { ...e, subject: name } : e)),
          subjects: s.subjects.some((x) => x.name === name)
            ? s.subjects
            : s.subjects.map((x) => (x.name === subject ? { ...x, name } : x)),
        }),
  }))
}

export function removeFolder(subject: string, topic: string) {
  const inside = (f: { subject: string; topic: string }) =>
    f.subject === subject && (!topic || f.topic === topic)
  set((s) => ({
    notes: Object.fromEntries(Object.entries(s.notes).filter(([, note]) => !inside(note))),
    folders: s.folders.filter((f) => !inside(f)),
  }))
}

export function subjectOf(name: string): Subject {
  const { subjects, settings } = get()
  return subjects.find((s) => s.name === name) ?? { name, max: settings.max, pass: settings.pass, grades: [] }
}

export function changeSubject(name: string, change: Partial<Subject>) {
  const next = { ...subjectOf(name), ...change }
  set((s) => ({ subjects: [...s.subjects.filter((x) => x.name !== name), next] }))
}
