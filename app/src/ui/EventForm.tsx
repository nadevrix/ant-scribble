import { useState } from 'react'
import { dayOf, readTime } from '../core/dates.ts'
import { shelves } from '../core/map.ts'
import type { Event, Kind } from '../core/types.ts'
import { changeEvent, get, newId, set, undoable } from '../data/store'
import { kindWord, useWords } from '../words'
import { Choice, Field, InkLink, PencilButton, Row, Say } from './basics'
import { Month } from './Month'
import { Sheet } from './screen'

const KINDS: Kind[] = ['exam', 'homework', 'project', 'reading', 'class', 'other']

/** Add or change a date. `event` empty means a new one. */
export function EventForm({ event, day, onClose }: { event?: Event; day?: string; onClose: () => void }) {
  const t = useWords()
  const [title, setTitle] = useState(event?.title ?? '')
  const [kind, setKind] = useState<Kind>(event?.kind ?? 'exam')
  const [date, setDate] = useState(event?.date || event?.guess || day || dayOf(new Date()))
  const [time, setTime] = useState(event?.time ?? '')
  const [subject, setSubject] = useState(event?.subject ?? '')
  const { notes, folders } = get()
  const subjects = shelves(Object.values(notes), folders)
    .map((shelf) => shelf.subject)
    .filter(Boolean)
  const save = () => {
    const change = { title: title.trim() || kindWord(kind), kind, date, time: readTime(time), subject }
    if (event) changeEvent(event.id, change)
    else {
      const fresh: Event = { ...change, id: newId('e'), written: '', note: '', done: false, steps: [] }
      undoable(t('addedToCalendar'), () => set((s) => ({ events: [...s.events, fresh] })))
    }
    onClose()
  }
  return (
    <Sheet open title={event?.title || t('addEvent')} onClose={onClose}>
      <Field label={t('eventTitle')} value={title} onChangeText={setTitle} />
      <Row style={{ flexWrap: 'wrap', gap: 8 }}>
        {KINDS.map((k) => (
          <Choice key={k} label={kindWord(k)} chosen={k === kind} onPress={() => setKind(k)} />
        ))}
      </Row>
      <Month day={date} onDay={setDate} />
      <Field
        label={t('time')}
        value={time}
        onChangeText={setTime}
        placeholder="10:00"
        keyboardType="numbers-and-punctuation"
      />
      {subjects.length > 0 && (
        <>
          <Say voice="small">{t('subject')}</Say>
          <Row style={{ flexWrap: 'wrap', gap: 8 }}>
            {['', ...subjects].map((s) => (
              <Choice
                key={s}
                label={s || t('noSubject')}
                chosen={s === subject}
                onPress={() => setSubject(s)}
              />
            ))}
          </Row>
        </>
      )}
      <PencilButton label={t('save')} onPress={save} />
      {event && (
        <InkLink
          label={t('remove')}
          tone="#d92b20"
          onPress={() => {
            undoable(t('removed'), () => set((s) => ({ events: s.events.filter((e) => e.id !== event.id) })))
            onClose()
          }}
        />
      )}
    </Sheet>
  )
}
