import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { BackHandler, Platform, Pressable, View } from 'react-native'
import { shelves } from '../../core/map.ts'
import { addFolder, removeFolder, removeNotes, renameFolder, undoable, useStore } from '../../data/store'
import { Field, IconButton, InkLink, PencilButton, Row, Say } from '../../ui/basics'
import { crayonOf, FolderGlyph } from '../../ui/Folder'
import { Grades } from '../../ui/Grades'
import { MoveSheet } from '../../ui/MoveSheet'
import { EmptyLine, NoteRow } from '../../ui/rows'
import { Header, Screen, Scroll, Sheet } from '../../ui/screen'
import { color } from '../../ui/theme'
import { useWords } from '../../words'

export default function FolderScreen() {
  const t = useWords()
  const { subject } = useLocalSearchParams<{ subject: string }>()
  const notes = useStore((s) => s.notes)
  const folders = useStore((s) => s.folders)
  const [chosen, setChosen] = useState<string[]>([])
  const [picking, setPicking] = useState(false)
  const [moving, setMoving] = useState(false)
  const [folded, setFolded] = useState<string[]>([])
  /** topic '' renames the subject; fresh makes a new topic. */
  const [naming, setNaming] = useState<{ topic: string; name: string; fresh?: boolean } | null>(null)
  const topics = useMemo(
    () => shelves(Object.values(notes), folders).find((s) => s.subject === subject)?.topics ?? [],
    [notes, folders, subject],
  )
  const count = topics.reduce((sum, topic) => sum + topic.notes.length, 0)
  const named = topics.filter((topic) => topic.topic).length
  const choosing = picking || chosen.length > 0
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  const stop = () => {
    setChosen([])
    setPicking(false)
  }

  useEffect(() => {
    if (!choosing || Platform.OS === 'web') return
    // Going back while choosing cancels the choice, like the file manager of the phone.
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      stop()
      return true
    })
    return () => back.remove()
  }, [choosing])

  const save = () => {
    const { topic, name, fresh } = naming!
    if (fresh) addFolder(subject, name.trim())
    else undoable(t('saved'), () => renameFolder(subject, topic, name.trim()))
    setNaming(null)
    if (!fresh && !topic) router.replace({ pathname: '/folder/[subject]', params: { subject: name.trim() } })
  }
  const tint = crayonOf(subject)
  return (
    <Screen bottom>
      <Header title={subject} back backLabel={t('folders')}>
        <IconButton
          icon="pencil"
          label={t('rename')}
          onPress={() => setNaming({ topic: '', name: subject })}
        />
        <IconButton
          icon="trash"
          label={t('remove')}
          onPress={() => {
            undoable(t('removed'), () => removeFolder(subject, ''))
            router.back()
          }}
        />
      </Header>
      <Scroll>
        <Row style={{ minHeight: 44 }}>
          <FolderGlyph tint={tint} size={30} />
          <Say voice="small" style={{ flex: 1 }}>
            {count === 1 ? t('noteCount') : t('notesCount', { n: count })}
            {named > 0 && ` · ${named === 1 ? t('topicCount') : t('topicsCount', { n: named })}`}
          </Say>
          {count > 0 && (
            <InkLink
              label={choosing ? t('cancel') : t('choose')}
              onPress={choosing ? stop : () => setPicking(true)}
            />
          )}
        </Row>
        {topics.map(({ topic, notes: list }) => {
          const closed = folded.includes(topic)
          return (
            <View key={topic} style={{ gap: 10 }}>
              {(!!topic || named > 0) && (
                <Row style={{ gap: 4 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: !closed }}
                    onPress={() => setFolded((f) => (closed ? f.filter((x) => x !== topic) : [...f, topic]))}
                    style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                  >
                    <Say voice="strong" tone={color.soft} style={{ width: 14 }}>
                      {closed ? '▸' : '▾'}
                    </Say>
                    <FolderGlyph tint={topic ? tint : color.sheet} size={24} />
                    <Say voice="heading" numberOfLines={2} style={{ flexShrink: 1, fontSize: 19 }}>
                      {topic || t('noTopic')}
                    </Say>
                    <Say voice="small">{list.length}</Say>
                  </Pressable>
                  {!!topic && (
                    <IconButton
                      icon="pencil"
                      size={20}
                      label={`${t('rename')}: ${topic}`}
                      onPress={() => setNaming({ topic, name: topic })}
                    />
                  )}
                </Row>
              )}
              {!closed &&
                list.map((note) => (
                  <NoteRow
                    key={note.id}
                    note={note}
                    picking={choosing}
                    chosen={chosen.includes(note.id)}
                    onHold={() => toggle(note.id)}
                    onPress={choosing ? () => toggle(note.id) : undefined}
                  />
                ))}
              {!closed && !list.length && <EmptyLine text={t('emptyFolder')} />}
            </View>
          )
        })}
        {!topics.length && <EmptyLine text={t('emptyFolder')} />}
        {!choosing && (
          <Row>
            <InkLink label={t('newTopic')} onPress={() => setNaming({ topic: '', name: '', fresh: true })} />
          </Row>
        )}
        <View style={{ borderTopWidth: 2, borderColor: color.rule, paddingTop: 16, gap: 10 }}>
          <Say voice="heading">{t('grades')}</Say>
          <Grades name={subject} />
        </View>
      </Scroll>
      {choosing && (
        <Row
          style={{
            backgroundColor: color.sheet,
            borderTopWidth: 2,
            borderColor: color.ink,
            paddingHorizontal: 20,
            gap: 22,
            flexWrap: 'wrap',
          }}
        >
          <Say voice="strong" style={{ flex: 1 }}>
            {t('selected', { n: chosen.length })}
          </Say>
          {chosen.length > 0 && <InkLink label={t('move')} onPress={() => setMoving(true)} />}
          {chosen.length > 0 && (
            <InkLink
              label={t('remove')}
              tone={color.red}
              onPress={() => {
                undoable(t('removed'), () => removeNotes(chosen))
                stop()
              }}
            />
          )}
          <InkLink label={t('cancel')} onPress={stop} />
        </Row>
      )}
      {moving && (
        <MoveSheet
          ids={chosen}
          onClose={() => {
            setMoving(false)
            stop()
          }}
        />
      )}
      <Sheet
        open={!!naming}
        title={naming?.fresh ? t('newTopic') : t('rename')}
        onClose={() => setNaming(null)}
      >
        <Field
          label={naming?.fresh ? t('topicName') : t('folderName')}
          value={naming?.name ?? ''}
          onChangeText={(name) => setNaming((n) => n && { ...n, name })}
          autoFocus
        />
        <PencilButton label={t('save')} disabled={!naming?.name.trim()} onPress={save} />
      </Sheet>
    </Screen>
  )
}
