import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { dayOf } from '../../core/dates.ts'
import { byDate, open } from '../../core/order.ts'
import { plain } from '../../core/plain.ts'
import type { Event } from '../../core/types.ts'
import { changeEvent, undoable, useStore } from '../../data/store'
import { AskReminders } from '../../ui/AskReminders'
import { buzz, IconButton, InkLink, PencilButton, Row, Say } from '../../ui/basics'
import { EventForm } from '../../ui/EventForm'
import { Month } from '../../ui/Month'
import { EmptyLine, whenOf } from '../../ui/rows'
import { Sketch } from '../../ui/Sketch'
import { Header, Screen, Scroll } from '../../ui/screen'
import { color } from '../../ui/theme'
import { kindWord, useWords } from '../../words'

export default function Calendar() {
  const t = useWords()
  const events = useStore((s) => s.events)
  const [day, setDay] = useState(dayOf(new Date()))
  const [form, setForm] = useState<Event | 'new' | null>(null)
  const dated = events.filter((e) => e.date)
  const marks = Object.fromEntries(
    dated.map((e) => [e.date, e.done ? color.rule : e.kind === 'exam' ? color.red : color.blue]),
  )
  const today = dated.filter((e) => e.date === day).sort(byDate)
  const coming = open(events)
    .filter((e) => e.date !== day)
    .sort(byDate)
  return (
    <Screen>
      <Header title={t('calendar')}>
        <IconButton icon="add" label={t('addEvent')} onPress={() => setForm('new')} />
      </Header>
      <Scroll>
        <Month day={day} onDay={setDay} marks={marks} />
        {today.map((e) => (
          <EventRow key={e.id} event={e} onEdit={() => setForm(e)} />
        ))}
        {!today.length && (
          <Row style={{ justifyContent: 'space-between' }}>
            <EmptyLine text={t('nothingThatDay')} />
            <InkLink label={t('addEvent')} onPress={() => setForm('new')} />
          </Row>
        )}
        <AskReminders />
        {coming.length > 0 && <Say voice="heading">{t('comingUp')}</Say>}
        {coming.map((e) => (
          <EventRow key={e.id} event={e} onEdit={() => setForm(e)} />
        ))}
        {!events.length && <PencilButton label={t('addEvent')} onPress={() => setForm('new')} />}
      </Scroll>
      {form && (
        <EventForm event={form === 'new' ? undefined : form} day={day} onClose={() => setForm(null)} />
      )}
    </Screen>
  )
}

function EventRow({ event, onEdit }: { event: Event; onEdit: () => void }) {
  const t = useWords()
  return (
    <Sketch
      fill={event.done ? color.paper : color.sheet}
      width={1.6}
      seed={Number(event.id.slice(1)) || 1}
      inner={{ paddingHorizontal: 18, paddingVertical: 10 }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('edit')}: ${event.title}`}
        onPress={onEdit}
      >
        <Say voice="small" tone={event.kind === 'exam' ? color.red : color.blue}>
          {kindWord(event.kind)} · {whenOf(event)}
        </Say>
        <Say voice="strong" style={event.done && { textDecorationLine: 'line-through' }}>
          {plain(event.title)}
        </Say>
        {!!event.subject && <Say voice="small">{event.subject}</Say>}
      </Pressable>
      <View style={{ alignItems: 'flex-start' }}>
        {event.done ? (
          <InkLink label={t('undo')} onPress={() => changeEvent(event.id, { done: false })} />
        ) : (
          <InkLink
            label={t('iDidIt')}
            onPress={() => {
              buzz('done')
              undoable(t('allDone'), () => changeEvent(event.id, { done: true }))
            }}
          />
        )}
      </View>
    </Sketch>
  )
}
