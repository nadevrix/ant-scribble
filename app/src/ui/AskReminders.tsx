import { Platform } from 'react-native'
import { daysUntil } from '../core/dates.ts'
import { allowReminders } from '../data/reminders'
import { changeSettings, say, useStore } from '../data/store'
import { useWords } from '../words'
import { Ant } from './Ant'
import { InkLink, Row, Say } from './basics'
import { Sketch } from './Sketch'
import { color } from './theme'

/** Offered once, when there is a date to remember. At the beginning nobody would know what it is for. */
export function AskReminders() {
  const t = useWords()
  const asked = useStore((s) => s.settings.asked)
  const some = useStore((s) => s.events.some((e) => e.date && !e.done && daysUntil(e.date) > 0))
  if (Platform.OS === 'web' || asked || !some) return null
  const answer = async (yes: boolean) => {
    changeSettings({ asked: true })
    if (yes && !(await allowReminders())) say(t('remindersOff'))
  }
  return (
    <Sketch fill={color.pale} seed={15} width={1.8} inner={{ padding: 18, gap: 8 }}>
      <Row>
        <Say voice="strong" style={{ flex: 1 }}>
          {t('remindMe')}
        </Say>
        <Ant film="mascot-wave" size={72} />
      </Row>
      <Say voice="small">{t('remindersWhy')}</Say>
      <Row style={{ columnGap: 28 }}>
        <InkLink label={t('remindersAsk')} onPress={() => answer(true)} />
        <InkLink label={t('notNow')} onPress={() => answer(false)} />
      </Row>
    </Sketch>
  )
}
