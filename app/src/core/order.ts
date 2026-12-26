// What goes first. Code decides it, so the same calendar always gives the same answer.
import { dateOf, daysUntil } from './dates.ts'
import type { Event, Kind, Remind, Step } from './types.ts'

const WEIGHT: Record<Kind, number> = { exam: 4, project: 3, homework: 3, reading: 1.5, class: 1, other: 1.5 }

export const open = (events: Event[], now = new Date()) =>
  events.filter((e) => !e.done && e.date && daysUntil(e.date, now) >= 0)

export const byDate = (a: Event, b: Event) =>
  dateOf(a.date, a.time || '23:59').getTime() - dateOf(b.date, b.time || '23:59').getTime()

/** Close things weigh more, and an exam weighs more than a reading of the same day. */
export function urgency(event: Event, now = new Date()): number {
  const days = Math.max(0, daysUntil(event.date, now))
  return WEIGHT[event.kind] / (days + 1)
}

export function mostUrgent(events: Event[], now = new Date()): Event | undefined {
  return open(events, now).sort((a, b) => urgency(b, now) - urgency(a, now) || byDate(a, b))[0]
}

/** Dates the notebook mentions but nobody could tell for sure. */
export const unsure = (events: Event[]) => events.filter((e) => !e.done && !e.date)

export const nextStep = (event: Event): Step | undefined => event.steps.find((step) => !step.done)

export interface Alarm {
  event: Event
  at: Date
  /** Days left when it rings */
  days: number
}

/**
 * Reminders come in a row (a week, three days, one day, the same day) and stop when the student says it is done.
 * Nothing rings at night, and at most `most` are kept because phones limit how many can wait.
 */
export function alarms(
  events: Event[],
  settings: { remind: Remind; quietFrom: number; quietTo: number },
  now = new Date(),
  most = 60,
): Alarm[] {
  if (settings.remind === 'none') return []
  const coming = open(events, now).sort(byDate)
  const list: Alarm[] = []
  coming.forEach((event, place) => {
    const big = event.kind === 'exam' || event.kind === 'project'
    const whole = settings.remind === 'all' || (settings.remind === 'next' ? place === 0 : big)
    for (const days of whole ? [7, 3, 1, 0] : [1]) {
      const at = dateOf(event.date, days ? '18:00' : '08:00')
      at.setDate(at.getDate() - days)
      if (!days && event.time) {
        const early = dateOf(event.date, event.time)
        early.setHours(early.getHours() - 2)
        if (early < at) at.setTime(early.getTime())
      }
      if (at > now) list.push({ event, at: outOfTheNight(at, settings), days })
    }
  })
  return list
    .filter((alarm) => alarm.at > now)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, most)
}

function outOfTheNight(at: Date, { quietFrom, quietTo }: { quietFrom: number; quietTo: number }): Date {
  const hour = at.getHours()
  const quiet =
    quietFrom > quietTo ? hour >= quietFrom || hour < quietTo : hour >= quietFrom && hour < quietTo
  if (!quiet) return at
  const moved = new Date(at)
  // Late at night goes to the evening before the silence; early in the morning waits until it ends.
  moved.setHours(hour >= quietFrom && quietFrom > quietTo ? quietFrom - 1 : quietTo, 0)
  return moved
}
