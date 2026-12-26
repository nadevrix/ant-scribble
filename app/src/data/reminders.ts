// Reminders live in the phone. Whenever the calendar changes, the whole row is planned again.
import * as Notifications from 'expo-notifications'
import { type Alarm, alarms } from '../core/order.ts'
import { t } from '../words'
import { changeEvent, get, useStore } from './store'

const CHANNEL = 'reminders'

export async function allowReminders(): Promise<boolean> {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: t('reminders'),
    importance: Notifications.AndroidImportance.HIGH,
  })
  const { granted } = await Notifications.requestPermissionsAsync()
  if (granted) await plan()
  return granted
}

export const remindersAllowed = async () => (await Notifications.getPermissionsAsync()).granted

export function sentence({ event, days }: Alarm): string {
  const when = days === 0 ? t('today') : days === 1 ? t('tomorrow') : t('inDays', { n: days })
  return event.time ? `${when}, ${event.time}` : when
}

async function plan() {
  if (!(await remindersAllowed())) return
  await Notifications.cancelAllScheduledNotificationsAsync()
  for (const alarm of alarms(get().events, get().settings)) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: alarm.event.title,
        body: sentence(alarm),
        categoryIdentifier: 'event',
        data: { event: alarm.event.id },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: alarm.at, channelId: CHANNEL },
    })
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
const planSoon = () => {
  clearTimeout(timer)
  timer = setTimeout(() => plan().catch((error) => console.warn('reminders', error)), 1500)
}

export function startReminders() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  })
  Notifications.setNotificationCategoryAsync('event', [
    { identifier: 'done', buttonTitle: t('iDidIt'), options: { opensAppToForeground: true } },
  ])
  // Touching "I did it" on the reminder is enough to stop the rest of the row.
  Notifications.addNotificationResponseReceivedListener((response) => {
    const id = response.notification.request.content.data?.event
    if (response.actionIdentifier === 'done' && typeof id === 'string') changeEvent(id, { done: true })
  })
  useStore.subscribe((now, before) => {
    if (now.events !== before.events || now.settings !== before.settings) planSoon()
  })
  planSoon()
}
