// A closed web page cannot ring. In the browser and on the desktop, reminders show up while the app is open.
import { type Alarm, alarms } from '../core/order.ts'
import { t } from '../words'
import { get, useStore } from './store'

export async function allowReminders(): Promise<boolean> {
  if (!('Notification' in window)) return false
  return (await Notification.requestPermission()) === 'granted'
}

export const remindersAllowed = async () => 'Notification' in window && Notification.permission === 'granted'

export function sentence({ event, days }: Alarm): string {
  const when = days === 0 ? t('today') : days === 1 ? t('tomorrow') : t('inDays', { n: days })
  return event.time ? `${when}, ${event.time}` : when
}

let timer = 0

function plan() {
  window.clearTimeout(timer)
  const [next] = alarms(get().events, get().settings)
  if (!next) return
  const wait = next.at.getTime() - Date.now()
  // Browsers cannot count more than 24 days; looking again every hour is enough.
  if (wait > 3_600_000) {
    timer = window.setTimeout(plan, 3_600_000)
    return
  }
  timer = window.setTimeout(async () => {
    if (await remindersAllowed())
      new Notification(next.event.title, { body: sentence(next), icon: '/icon-192.png' })
    plan()
  }, wait)
}

export function startReminders() {
  useStore.subscribe((now, before) => {
    if (now.events !== before.events || now.settings !== before.settings) plan()
  })
  plan()
}
