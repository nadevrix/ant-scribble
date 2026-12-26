import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { search, shelves } from '../../core/map.ts'
import { addFolder, useStore } from '../../data/store'
import { Ant } from '../../ui/Ant'
import { Field, Icon, IconButton, InkLink, PencilButton, Row, Say } from '../../ui/basics'
import { EmptyLine, NoteRow, wrongOnes } from '../../ui/rows'
import { Sketch } from '../../ui/Sketch'
import { Header, Screen, Scroll, Sheet } from '../../ui/screen'
import { color, font } from '../../ui/theme'
import { useWords } from '../../words'

export default function Folders() {
  const t = useWords()
  const notes = useStore((s) => s.notes)
  const folders = useStore((s) => s.folders)
  const [words, setWords] = useState('')
  const [naming, setNaming] = useState<string | null>(null)
  const all = useMemo(() => Object.values(notes), [notes])
  const shelf = useMemo(() => shelves(all, folders), [all, folders])
  const found = useMemo(() => search(all, words), [all, words])
  const unfiled = all.filter((n) => !n.subject)
  const named = shelf.filter((s) => s.subject)
  return (
    <Screen>
      <Header title={t('folders')}>
        <IconButton icon="settings" label={t('settings')} onPress={() => router.push('/settings')} />
      </Header>
      <Scroll>
        {all.length > 0 && (
          <Field
            placeholder={t('search')}
            value={words}
            onChangeText={setWords}
            returnKeyType="search"
            autoCorrect={false}
          />
        )}
        {words.trim().length > 1 ? (
          <View style={{ gap: 10 }}>
            {found.map((note) => (
              <NoteRow key={note.id} note={note} />
            ))}
            {!found.length && <EmptyLine text={t('nothingFound')} />}
          </View>
        ) : (
          <>
            {!named.length && !unfiled.length && (
              <View style={{ alignItems: 'center', gap: 10, paddingTop: 20 }}>
                <Ant film="organizer-carry" size={200} />
                <Say voice="heading" style={{ textAlign: 'center' }}>
                  {t('noFolders')}
                </Say>
                <Say style={{ textAlign: 'center', maxWidth: 380 }}>{t('noFoldersBody')}</Say>
              </View>
            )}
            {unfiled.length > 0 && (
              <View style={{ gap: 10 }}>
                <Say voice="heading">{t('unfiled')}</Say>
                {unfiled.map((note) => (
                  <NoteRow key={note.id} note={note} />
                ))}
              </View>
            )}
            <View style={{ gap: 12 }}>
              {named.map(({ subject, topics }, i) => {
                const inside = topics.flatMap((topic) => topic.notes)
                const wrong = inside.reduce((sum, note) => sum + wrongOnes(note), 0)
                return (
                  <Pressable
                    key={subject}
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/folder/[subject]', params: { subject } })}
                  >
                    {({ pressed }) => (
                      <Sketch
                        fill={pressed ? color.pale : color.sheet}
                        seed={i + 20}
                        inner={{ padding: 18, flexDirection: 'row', alignItems: 'center', gap: 16 }}
                      >
                        <Icon name="folder" size={34} />
                        <View style={{ flex: 1 }}>
                          <Say voice="heading" style={{ fontFamily: font.bold, fontSize: 20 }}>
                            {subject}
                          </Say>
                          <Say voice="small" numberOfLines={2}>
                            {topics
                              .map((topic) => topic.topic)
                              .filter(Boolean)
                              .join(', ') || t('emptyFolder')}
                          </Say>
                          {wrong > 0 && (
                            <Say voice="hand" tone={color.red} style={{ fontSize: 19 }}>
                              {t('mistakes')}
                            </Say>
                          )}
                        </View>
                        <Say voice="small">
                          {inside.length === 1 ? t('noteCount') : t('notesCount', { n: inside.length })}
                        </Say>
                      </Sketch>
                    )}
                  </Pressable>
                )
              })}
            </View>
            <Row>
              <InkLink label={t('newFolder')} onPress={() => setNaming('')} />
            </Row>
          </>
        )}
      </Scroll>
      <Sheet open={naming !== null} title={t('newFolder')} onClose={() => setNaming(null)}>
        <Field label={t('folderName')} value={naming ?? ''} onChangeText={setNaming} autoFocus />
        <PencilButton
          label={t('save')}
          disabled={!naming?.trim()}
          onPress={() => {
            addFolder(naming!.trim())
            setNaming(null)
          }}
        />
      </Sheet>
    </Screen>
  )
}
