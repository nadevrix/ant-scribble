// Now: one single thing to do. Choosing among twenty is what freezes people, so the phone chooses.
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { dateOf } from '../../core/dates.ts'
import { mostUrgent, nextStep, unsure } from '../../core/order.ts'
import { plain } from '../../core/plain.ts'
import type { Event, Note } from '../../core/types.ts'
import { resume, tryAgain } from '../../data/boss'
import { addExample } from '../../data/example'
import { planSteps, smallestStep } from '../../data/plan'
import { changeEvent, type Pause, removeNotes, undoable, useStore } from '../../data/store'
import { Ant, type Film, Walkers } from '../../ui/Ant'
import { AskReminders } from '../../ui/AskReminders'
import { buzz, IconButton, InkLink, PencilButton, Row, Say } from '../../ui/basics'
import { EventForm } from '../../ui/EventForm'
import { Pencil } from '../../ui/Pencil'
import { whenOf, wrongOnes } from '../../ui/rows'
import { Sketch } from '../../ui/Sketch'
import { Header, Screen, Scroll } from '../../ui/screen'
import { color, useWide } from '../../ui/theme'
import { isWord, kindWord, language, useWords } from '../../words'

export default function Now() {
  const t = useWords()
  const notes = useStore((s) => s.notes)
  const events = useStore((s) => s.events)
  const pause = useStore((s) => s.pause)
  const wide = useWide()
  const all = Object.values(notes)
  const read = all.filter((n) => n.stages.read === 'done')
  const question = unsure(events)[0]
  const event = mostUrgent(events)
  const mistake = read.find((n) => wrongOnes(n) && !n.opened)
  const oldest = [...read].sort((a, b) => a.opened - b.opened)[0]
  return (
    <Screen>
      <Header title={t('now')}>
        {/* On a computer Settings is already in the column at the side. */}
        {!wide && (
          <IconButton icon="settings" label={t('settings')} onPress={() => router.push('/settings')} />
        )}
      </Header>
      <Scroll>
        {!all.length && !events.length && <Empty />}
        <Working notes={all} pause={pause} />
        {event && mistake && (
          <InkLink
            label={`${t('seeMistake')}: ${plain(mistake.title)}`}
            tone={color.red}
            onPress={() => router.push(`/note/${mistake.id}`)}
          />
        )}
        {event ? (
          <Task key={event.id} event={event} />
        ) : mistake ? (
          <NoteCard note={mistake} title={t('seeMistake')} film="mascot-oops" />
        ) : (
          oldest && <NoteCard note={oldest} title={t('reread')} film="mascot-idle" />
        )}
        {question && <Question event={question} />}
        {event && !question && <AskReminders />}
      </Scroll>
      {all.length > 0 && (
        <View>
          <Say voice="small" style={{ textAlign: 'center', paddingHorizontal: 20 }}>
            {all.length === 1 ? t('colonyOne') : t('colony', { n: all.length })}
          </Say>
          <Walkers count={all.length} />
        </View>
      )}
    </Screen>
  )
}

function Empty() {
  const t = useWords()
  return (
    <View style={{ alignItems: 'center', gap: 12, paddingTop: 10 }}>
      <Ant film="mascot-wave" size={230} />
      <Say voice="title" style={{ textAlign: 'center' }}>
        {t('emptyTitle')}
      </Say>
      <Say style={{ textAlign: 'center', maxWidth: 380 }}>{t('emptyBody')}</Say>
      <PencilButton
        icon="camera"
        label={t('addPage')}
        onPress={() => router.push('/add')}
        style={{ marginTop: 8 }}
      />
      <InkLink label={t('seeExample')} onPress={addExample} />
    </View>
  )
}

function Task({ event }: { event: Event }) {
  const t = useWords()
  const wide = useWide()
  const { width } = useWindowDimensions()
  const [ends, setEnds] = useState(0)
  const [now, setNow] = useState(0)
  const [easier, setEasier] = useState(false)
  const [cheer, setCheer] = useState(false)
  useEffect(() => {
    planSteps(event)
  }, [event])
  useEffect(() => {
    if (!ends) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [ends])

  const planned = nextStep(event)
  const finished = event.steps.length > 0 && !planned
  const step = easier || !planned ? smallestStep(event) : planned
  const total = step.minutes * 60_000
  const left = ends ? Math.max(0, ends - now) : total
  const more = event.steps.filter((s) => !s.done).length - 1

  const complete = () => {
    setEnds(0)
    buzz('done')
    setCheer(true)
    setTimeout(() => setCheer(false), 2600)
    // The tiny step is a way in: the planned one is still there after it.
    if (easier || !planned) setEasier(false)
    else changeEvent(event.id, { steps: event.steps.map((s) => (s === planned ? { ...s, done: true } : s)) })
  }
  const finish = () => {
    buzz('done')
    undoable(t('allDone'), () => changeEvent(event.id, { done: true }))
  }
  const film: Film = cheer || finished ? 'mascot-cheer' : ends ? 'mascot-write' : 'mascot-idle'
  const pencil = Math.min(wide ? 560 : width - 40, 640) - 48
  return (
    <Sketch fill={color.sheet} seed={5} inner={{ padding: 24, gap: 12 }}>
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Say voice="strong" tone={color.blue}>
            {kindWord(event.kind)} · {whenOf(event)}
          </Say>
          <Say>{plain(event.title)}</Say>
        </View>
        <View style={{ marginTop: -14, marginRight: -10 }}>
          <Ant film={film} size={104} />
        </View>
      </Row>
      {finished ? (
        <>
          <Say voice="hand" style={{ fontSize: 28, lineHeight: 34 }}>
            {t('allSteps')}
          </Say>
          <PencilButton label={t('iDidIt')} onPress={finish} />
        </>
      ) : (
        <>
          <Say voice="hand" style={{ fontSize: 28, lineHeight: 34 }}>
            {plain(step.text)}
          </Say>
          <Pencil left={left / total} width={pencil} />
          <Say voice="strong">
            {ends && !left
              ? t('timeUp')
              : left < 60_000
                ? t('secondsLeft')
                : t('minutes', { n: Math.ceil(left / 60_000) })}
          </Say>
          <PencilButton
            label={ends ? t('done') : t('start')}
            onPress={
              ends
                ? complete
                : () => {
                    setNow(Date.now())
                    setEnds(Date.now() + total)
                  }
            }
          />
          <Row style={{ flexWrap: 'wrap', columnGap: 24, rowGap: 0 }}>
            {!!step.note && (
              <InkLink label={t('openNote')} onPress={() => router.push(`/note/${step.note}`)} />
            )}
            {ends ? (
              <InkLink label={t('stop')} onPress={() => setEnds(0)} />
            ) : (
              !easier && !!planned && <InkLink label={t('smaller')} onPress={() => setEasier(true)} />
            )}
            {!ends && <InkLink label={t('iDidIt')} onPress={finish} />}
          </Row>
          {more > 0 && !ends && <Say voice="small">{t('moreSteps', { n: more })}</Say>}
        </>
      )}
    </Sketch>
  )
}

function NoteCard({ note, title, film }: { note: Note; title: string; film: Film }) {
  const t = useWords()
  return (
    <Sketch fill={color.sheet} seed={6} inner={{ padding: 24, gap: 12 }}>
      <Row>
        <View style={{ flex: 1, gap: 4 }}>
          <Say voice="heading">{title}</Say>
          <Say>{plain(note.title)}</Say>
        </View>
        <Ant film={film} size={104} />
      </Row>
      <PencilButton label={t('openNote')} onPress={() => router.push(`/note/${note.id}`)} />
    </Sketch>
  )
}

/** A date the notebook does not make clear. It is asked once, and any answer is fine. */
function Question({ event }: { event: Event }) {
  const t = useWords()
  const [choosing, setChoosing] = useState(false)
  const guess = event.guess
    ? dateOf(event.guess).toLocaleDateString(language(), { weekday: 'long', day: 'numeric', month: 'long' })
    : ''
  return (
    <Sketch fill={color.pale} seed={9} width={1.8} inner={{ padding: 20, gap: 8 }}>
      <Say voice="strong">
        {guess
          ? t('isItThen', { title: plain(event.title), date: guess })
          : `${plain(event.title)}: ${t('whichDay')}`}
      </Say>
      {!!event.written && <Say voice="small">{t('notebookSays', { date: event.written })}</Say>}
      <Row style={{ flexWrap: 'wrap', columnGap: 24, rowGap: 0 }}>
        {!!guess && <InkLink label={t('yes')} onPress={() => changeEvent(event.id, { date: event.guess })} />}
        <InkLink label={t('chooseDay')} onPress={() => setChoosing(true)} />
        <InkLink
          label={t('notADate')}
          onPress={() => undoable(t('removed'), () => changeEvent(event.id, { done: true }))}
        />
      </Row>
      {choosing && <EventForm event={event} onClose={() => setChoosing(false)} />}
    </Sketch>
  )
}

function Working({ notes, pause }: { notes: Note[]; pause: Pause }) {
  const t = useWords()
  const failed = notes.filter((n) => n.stages.read === 'fail')
  const busy = notes
    .map((note) => {
      const { read, file, polish } = note.stages
      const solving = note.exercises.some((e) => e.state === 'run')
      const [film, text]: [Film, string] =
        read === 'run'
          ? ['organizer-walk', t('reading')]
          : solving
            ? ['engineer-write', t('solving')]
            : file === 'run'
              ? ['organizer-carry', t('filing')]
              : polish === 'run'
                ? ['literary-write', t('polishing')]
                : ['mascot-idle', t('waiting')]
      const open =
        Object.values(note.stages).includes('wait') || note.exercises.some((e) => e.state === 'wait')
      const active = [read, file, polish].includes('run') || solving
      return { note, film, text, active, shown: read !== 'fail' && (active || open) }
    })
    .filter((x) => x.shown)
    .sort((a, b) => Number(b.active) - Number(a.active))
  if (!busy.length && !failed.length) return null
  return (
    <View style={{ gap: 10 }}>
      {busy.length > 0 && <Say voice="heading">{t('antsWorking')}</Say>}
      {pause && busy.length > 0 && (
        <Row>
          <Say style={{ flex: 1 }}>{t(pause === 'pages' ? 'pagesUsed' : pause)}</Say>
          {pause === 'pages' ? (
            <InkLink label={t('yourPlan')} onPress={() => router.push('/settings')} />
          ) : (
            <InkLink label={t('tryAgain')} onPress={resume} />
          )}
        </Row>
      )}
      {busy.slice(0, 5).map(({ note, film, text }) => (
        <Row key={note.id}>
          <Ant film={film} size={64} />
          <View style={{ flex: 1 }}>
            <Say numberOfLines={1}>{plain(note.title) || t('newPage')}</Say>
            <Say voice="small">{text}</Say>
          </View>
        </Row>
      ))}
      {failed.map((note) => (
        <Row key={note.id}>
          <Ant film="mascot-oops" size={64} />
          <View style={{ flex: 1 }}>
            <Say>{isWord(note.problem) ? t(note.problem) : note.problem || t('failed')}</Say>
            <Row style={{ gap: 24 }}>
              <InkLink label={t('tryAgain')} onPress={() => tryAgain(note.id)} />
              <InkLink
                label={t('remove')}
                tone={color.red}
                onPress={() => undoable(t('removed'), () => removeNotes([note.id]))}
              />
            </Row>
          </View>
        </Row>
      ))}
    </View>
  )
}
