import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'
import { plain } from '../../core/plain.ts'
import { tryAgain } from '../../data/boss'
import { changeNote, get, removeNotes, set, undoable, useStore } from '../../data/store'
import { Ant } from '../../ui/Ant'
import { buzz, Field, IconButton, InkLink, PencilButton, Row, Say } from '../../ui/basics'
import { MoveSheet } from '../../ui/MoveSheet'
import { Paper } from '../../ui/Paper'
import { notePage } from '../../ui/pages'
import { ReportSheet } from '../../ui/ReportSheet'
import { wrongOnes } from '../../ui/rows'
import { Header, Screen, Scroll } from '../../ui/screen'
import { COLUMN, color } from '../../ui/theme'
import { isWord, useWords } from '../../words'

export default function NoteScreen() {
  const t = useWords()
  const { id } = useLocalSearchParams<{ id: string }>()
  const note = useStore((s) => s.notes[id])
  const lang = useStore((s) => s.settings.lang)
  const [original, setOriginal] = useState(false)
  const [moving, setMoving] = useState(false)
  /** '' is the whole page, a number is one exercise. */
  const [reporting, setReporting] = useState<string | null>(null)
  const [draft, setDraft] = useState<{ title: string; body: string } | null>(null)

  useEffect(() => {
    const seen = get().notes[id]
    if (!seen) return
    if (!seen.opened && wrongOnes(seen)) buzz('found')
    changeNote(id, { opened: Date.now() })
  }, [id])

  const html = useMemo(() => (note ? notePage(note, original) : ''), [note, original, lang])
  if (!note) {
    return (
      <Screen bottom>
        <Header title={t('nothingFound')} back />
      </Screen>
    )
  }

  if (draft) {
    const save = () => {
      undoable(t('saved'), () =>
        changeNote(id, { title: draft.title.trim(), body: draft.body, edited: true }),
      )
      setDraft(null)
    }
    return (
      <Screen bottom>
        <Header title={t('edit')} />
        <Scroll>
          <Field
            label={t('title')}
            value={draft.title}
            onChangeText={(title) => setDraft({ ...draft, title })}
          />
          <Field value={draft.body} onChangeText={(body) => setDraft({ ...draft, body })} multiline />
          {note.exercises.length > 0 && <Say voice="small">{t('editHelp')}</Say>}
          <PencilButton label={t('save')} onPress={save} />
          <InkLink label={t('cancel')} onPress={() => setDraft(null)} />
        </Scroll>
      </Screen>
    )
  }

  const askTeacher = (text: string) => {
    set({ asking: { note: id, text } })
    router.push('/teacher')
  }
  const act = (name: string, arg: string) => {
    if (name === 'ask') askTeacher(t('askExercise', { n: arg }))
    if (name === 'share') router.push({ pathname: '/share/[id]', params: { id, n: arg } })
    if (name === 'original') setOriginal((x) => !x)
    if (name === 'report') setReporting(arg)
  }
  const { read } = note.stages
  const place = [note.subject, note.topic].filter(Boolean).join(' › ')
  return (
    <Screen bottom>
      <Header title={plain(note.title) || t('newPage')} back>
        {read === 'done' && (
          <>
            <IconButton
              icon="pencil"
              label={t('edit')}
              onPress={() => setDraft({ title: note.title, body: note.body })}
            />
            <IconButton icon="folder" label={t('move')} onPress={() => setMoving(true)} />
          </>
        )}
        <IconButton
          icon="trash"
          label={t('remove')}
          onPress={() => {
            undoable(t('removed'), () => removeNotes([id]))
            router.back()
          }}
        />
      </Header>
      {read === 'done' ? (
        <>
          {!!place && (
            <Say
              voice="small"
              style={{
                width: '100%',
                maxWidth: COLUMN,
                alignSelf: 'center',
                paddingHorizontal: 20,
                paddingTop: 10,
              }}
            >
              {place} · {t('levelOf', { n: note.level })}
            </Say>
          )}
          <Paper html={html} onAct={act} />
          <View style={{ borderTopWidth: 1.5, borderColor: color.rule, backgroundColor: color.sheet }}>
            <Row
              style={{
                width: '100%',
                maxWidth: COLUMN,
                alignSelf: 'center',
                paddingHorizontal: 20,
                paddingVertical: 8,
              }}
            >
              <PencilButton
                icon="teacher"
                label={t('askNote')}
                style={{ flex: 1 }}
                onPress={() => askTeacher('')}
              />
            </Row>
          </View>
        </>
      ) : (
        <Scroll style={{ alignItems: 'center', paddingTop: 40 }}>
          <Ant film={read === 'fail' ? 'mascot-oops' : 'organizer-walk'} size={190} />
          <Say voice="hand" style={{ fontSize: 26, lineHeight: 32, textAlign: 'center' }}>
            {read === 'fail'
              ? isWord(note.problem)
                ? t(note.problem)
                : note.problem
              : t(read === 'run' ? 'reading' : 'waiting')}
          </Say>
          {read === 'fail' && <PencilButton label={t('tryAgain')} onPress={() => tryAgain(id)} />}
        </Scroll>
      )}
      {moving && <MoveSheet ids={[id]} onClose={() => setMoving(false)} />}
      {reporting !== null && (
        <ReportSheet
          agent={reporting ? 'engineer' : 'note'}
          about={reporting ? t('reportOf', { n: reporting }) : ''}
          answer={JSON.stringify(
            reporting
              ? note.exercises[Number(reporting) - 1]
              : { body: note.body, exercises: note.exercises },
          )}
          onClose={() => setReporting(null)}
        />
      )}
    </Screen>
  )
}
