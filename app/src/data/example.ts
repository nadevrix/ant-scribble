// The first page of the app: a real answer of the ants, saved, so it works without internet and costs nothing.

import { addDays, dayOf } from '../core/dates.ts'
import saved from '../core/example.json'
import type { Comparison, Event, Kind, Note, Solution } from '../core/types.ts'
import { language } from '../words'
import { addFolder, newId, set } from './store'

export const example = () => saved[language()]

export function addExample(): string {
  const { title, original, body, changes, subject, topic, level, line, event, exercise } = example()
  const id = newId('n')
  const note: Note = {
    id,
    title,
    original,
    body,
    changes,
    subject,
    topic,
    level,
    line,
    created: Date.now(),
    opened: 0,
    stages: { read: 'done', polish: 'done', file: 'done' },
    problem: '',
    wish: '',
    hasPhoto: false,
    typed: '',
    edited: false,
    exercises: [
      {
        ...exercise,
        state: 'done',
        solution: exercise.solution as Solution,
        comparison: exercise.comparison as Comparison,
      },
    ],
  }
  const exam: Event = {
    id: newId('e'),
    title: event.title,
    subject,
    kind: event.kind as Kind,
    // Always a few days away, whenever the app is opened for the first time.
    date: addDays(dayOf(new Date()), 5),
    time: event.time,
    written: event.written,
    note: id,
    done: false,
    steps: [],
  }
  set((s) => ({ notes: { ...s.notes, [id]: note }, events: [...s.events, exam] }))
  addFolder(subject, topic)
  return id
}
