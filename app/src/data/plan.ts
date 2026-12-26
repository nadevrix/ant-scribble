// Cuts something big into steps that can be started. The first one always takes two minutes.
import { daysUntil } from '../core/dates.ts'
import { noteForAgents, search } from '../core/map.ts'
import type { Event, Step } from '../core/types.ts'
import { t } from '../words'
import { call, type PlanReply } from './server'
import { changeEvent, get } from './store'

const asked = new Set<string>()

export async function planSteps(event: Event): Promise<void> {
  if (event.steps.length || asked.has(event.id)) return
  asked.add(event.id)
  const { notes } = get()
  const mine = Object.values(notes)
  const related = [
    ...(notes[event.note] ? [notes[event.note]] : []),
    ...search(mine, `${event.title} ${event.subject}`),
  ].filter((note, i, all) => all.indexOf(note) === i)
  const text = related
    .slice(0, 3)
    .map((note) => `(${note.id}) ${noteForAgents(note).slice(0, 2500)}`)
    .join('\n\n')
  try {
    const what = `${event.kind}: ${event.title}${event.subject ? ` (${event.subject})` : ''}`.slice(0, 340)
    const { steps } = await call<PlanReply>('plan', {
      event: `${what}, in ${daysUntil(event.date)} days`,
      notes: text,
    })
    changeEvent(event.id, {
      steps: steps.map((step): Step => ({ ...step, note: notes[step.note] ? step.note : '', done: false })),
    })
  } catch (error) {
    console.warn('plan', error)
    // Without internet there is still a first step. It will ask for the rest next time the app opens.
  }
}

/** What to do right now when there is no plan yet, or when even the first step feels like too much. */
export function smallestStep(event: Event): Step {
  const note = get().notes[event.note] ? event.note : ''
  return { text: t(note ? 'smallerStep' : 'smallerStepNoNote'), minutes: 1, note, done: false }
}
