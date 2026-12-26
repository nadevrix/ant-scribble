import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { search, shelves } from '../../core/map.ts'
import { addFolder, useStore } from '../../data/store'
import { Ant } from '../../ui/Ant'
import { Field, Icon, IconButton, PencilButton, Say } from '../../ui/basics'
import { crayonOf, FolderShape } from '../../ui/Folder'
import { AdCard } from '../../ui/PlanPart'
import { EmptyLine, NoteRow, wrongOnes } from '../../ui/rows'
import { Sketch } from '../../ui/Sketch'
import { Header, Screen, Scroll, Sheet } from '../../ui/screen'
import { color, useWide } from '../../ui/theme'
import { useWords } from '../../words'

const GAP = 12

export default function Folders() {
  const t = useWords()
  const notes = useStore((s) => s.notes)
  const folders = useStore((s) => s.folders)
  const [words, setWords] = useState('')
  const [naming, setNaming] = useState<string | null>(null)
  const [width, setWidth] = useState(0)
  const wide = useWide()
  const all = useMemo(() => Object.values(notes), [notes])
  const shelf = useMemo(() => shelves(all, folders), [all, folders])
  const found = useMemo(() => search(all, words), [all, words])
  const unfiled = all.filter((n) => !n.subject)
  const named = shelf.filter((s) => s.subject)
  // Two folders side by side on a phone, three on a computer, like the files of the phone.
  const columns = width >= 600 ? 3 : 2
  const tile = Math.floor((width - GAP * (columns - 1)) / columns)
  return (
    <Screen>
      <Header title={t('folders')}>
        {!wide && (
          <IconButton icon="settings" label={t('settings')} onPress={() => router.push('/settings')} />
        )}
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
            <View
              onLayout={({ nativeEvent }) => setWidth(Math.round(nativeEvent.layout.width))}
              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}
            >
              {tile > 0 &&
                named.map(({ subject, topics }, i) => {
                  const inside = topics.flatMap((topic) => topic.notes)
                  const wrong = inside.reduce((sum, note) => sum + wrongOnes(note), 0)
                  const names = topics.map((topic) => topic.topic).filter(Boolean)
                  return (
                    <Pressable
                      key={subject}
                      accessibilityRole="button"
                      accessibilityLabel={subject}
                      onPress={() => router.push({ pathname: '/folder/[subject]', params: { subject } })}
                      style={{ width: tile }}
                    >
                      {({ pressed }) => (
                        <FolderShape
                          tint={crayonOf(subject)}
                          seed={i + 20}
                          pressed={pressed}
                          inner={{ minHeight: 146, paddingHorizontal: 14, paddingBottom: 12, gap: 2 }}
                        >
                          <Say voice="strong" numberOfLines={2} style={{ marginTop: 10 }}>
                            {subject}
                          </Say>
                          <Say voice="small" numberOfLines={1}>
                            {inside.length === 1 ? t('noteCount') : t('notesCount', { n: inside.length })}
                          </Say>
                          {names.length > 0 && (
                            <Say voice="small" numberOfLines={1}>
                              {names.join(', ')}
                            </Say>
                          )}
                          {wrong > 0 && (
                            <Say voice="hand" tone={color.red} style={{ fontSize: 19 }}>
                              {wrong === 1 ? t('mistakes') : t('mistakesCount', { n: wrong })}
                            </Say>
                          )}
                        </FolderShape>
                      )}
                    </Pressable>
                  )
                })}
              {tile > 0 && (
                <Pressable accessibilityRole="button" onPress={() => setNaming('')} style={{ width: tile }}>
                  {({ pressed }) => (
                    <Sketch
                      fill={pressed ? color.pale : undefined}
                      stroke={color.soft}
                      width={1.4}
                      seed={41}
                      inner={{
                        minHeight: 146,
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        padding: 12,
                      }}
                    >
                      <Icon name="add" size={26} tone={color.blue} />
                      <Say voice="strong" tone={color.blue} style={{ textAlign: 'center' }}>
                        {t('newFolder')}
                      </Say>
                    </Sketch>
                  )}
                </Pressable>
              )}
            </View>
            {unfiled.length > 0 && (
              <View style={{ gap: 10 }}>
                <Say voice="heading">{t('unfiled')}</Say>
                {unfiled.map((note) => (
                  <NoteRow key={note.id} note={note} />
                ))}
              </View>
            )}
            <AdCard />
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
