import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { BackHandler, View } from 'react-native'
import { shelves } from '../../core/map.ts'
import { removeFolder, removeNotes, renameFolder, undoable, useStore } from '../../data/store'
import { Field, IconButton, InkLink, PencilButton, Row, Say } from '../../ui/basics'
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
  const [moving, setMoving] = useState(false)
  const [renaming, setRenaming] = useState<{ topic: string; name: string } | null>(null)
  const topics = useMemo(
    () => shelves(Object.values(notes), folders).find((s) => s.subject === subject)?.topics ?? [],
    [notes, folders, subject],
  )
  const count = topics.reduce((sum, topic) => sum + topic.notes.length, 0)
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))

  useEffect(() => {
    if (!chosen.length) return
    // Going back while choosing cancels the choice, like the file manager of the phone.
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setChosen([])
      return true
    })
    return () => back.remove()
  }, [chosen.length])

  const rename = () => {
    const { topic, name } = renaming!
    undoable(t('saved'), () => renameFolder(subject, topic, name.trim()))
    setRenaming(null)
    if (!topic) router.replace({ pathname: '/folder/[subject]', params: { subject: name.trim() } })
  }
  return (
    <Screen bottom>
      <Header title={subject} back>
        <IconButton
          icon="pencil"
          label={t('rename')}
          onPress={() => setRenaming({ topic: '', name: subject })}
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
        <Grades name={subject} />
        {topics.map(({ topic, notes: list }) => (
          <View key={topic} style={{ gap: 10 }}>
            {!!topic && (
              <Row>
                <Say voice="heading" style={{ flex: 1 }}>
                  {topic}
                </Say>
                <IconButton
                  icon="pencil"
                  size={20}
                  label={`${t('rename')}: ${topic}`}
                  onPress={() => setRenaming({ topic, name: topic })}
                />
              </Row>
            )}
            {list.map((note) => (
              <NoteRow
                key={note.id}
                note={note}
                chosen={chosen.includes(note.id)}
                onHold={() => toggle(note.id)}
                onPress={chosen.length ? () => toggle(note.id) : undefined}
              />
            ))}
            {!list.length && <EmptyLine text={t('emptyFolder')} />}
          </View>
        ))}
        {!topics.length && <EmptyLine text={t('emptyFolder')} />}
        {count > 1 && !chosen.length && <Say voice="small">{t('holdHint')}</Say>}
      </Scroll>
      {chosen.length > 0 && (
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
          <InkLink label={t('move')} onPress={() => setMoving(true)} />
          <InkLink
            label={t('remove')}
            tone={color.red}
            onPress={() => {
              undoable(t('removed'), () => removeNotes(chosen))
              setChosen([])
            }}
          />
          <InkLink label={t('cancel')} onPress={() => setChosen([])} />
        </Row>
      )}
      {moving && (
        <MoveSheet
          ids={chosen}
          onClose={() => {
            setMoving(false)
            setChosen([])
          }}
        />
      )}
      <Sheet open={!!renaming} title={t('rename')} onClose={() => setRenaming(null)}>
        <Field
          label={t('folderName')}
          value={renaming?.name ?? ''}
          onChangeText={(name) => setRenaming((r) => r && { ...r, name })}
          autoFocus
        />
        <PencilButton label={t('save')} disabled={!renaming?.name.trim()} onPress={rename} />
      </Sheet>
    </Screen>
  )
}
