// Days are plain YYYY-MM-DD text in the student's own time zone. No UTC surprises near midnight.
const two = (n: number) => String(n).padStart(2, '0')

export const dayOf = (date: Date) =>
  `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`

export function dateOf(day: string, time = ''): Date {
  const [y, m, d] = day.split('-').map(Number)
  const [h, min] = time ? time.split(':').map(Number) : [0, 0]
  return new Date(y, m - 1, d, h, min)
}

export function addDays(day: string, amount: number): string {
  const date = dateOf(day)
  date.setDate(date.getDate() + amount)
  return dayOf(date)
}

export function daysUntil(day: string, now = new Date()): number {
  return Math.round((dateOf(day).getTime() - dateOf(dayOf(now)).getTime()) / 86_400_000)
}

export function isDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && dayOf(dateOf(value)) === value
}

/** Accepts 9, 9:30, 930, 9pm. Returns HH:MM, or empty when it is not a time. */
export function readTime(raw: string): string {
  const match = raw
    .trim()
    .toLowerCase()
    .match(/^(\d{1,2})[:.h]?(\d{2})?\s*(am|pm)?$/)
  if (!match) return ''
  let hour = Number(match[1])
  const minute = Number(match[2] ?? 0)
  if (match[3] === 'pm' && hour < 12) hour += 12
  if (match[3] === 'am' && hour === 12) hour = 0
  return hour < 24 && minute < 60 ? `${two(hour)}:${two(minute)}` : ''
}

/** Weeks that cover a month, starting on Monday. */
export function monthGrid(year: number, month: number): string[][] {
  const first = new Date(year, month, 1)
  const start = addDays(dayOf(first), -((first.getDay() + 6) % 7))
  const weeks: string[][] = []
  for (let w = 0; w < 6; w++) {
    const week = Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d))
    if (w > 0 && dateOf(week[0]).getMonth() !== month) break
    weeks.push(week)
  }
  return weeks
}
