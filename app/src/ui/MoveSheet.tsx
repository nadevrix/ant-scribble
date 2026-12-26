import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { shelves } from '../core/map.ts'
import { get, moveNotes, undoable } from '../data/store'
import { useWords } from '../words'
import { Field, PencilButton, Say } from './basics'
import { crayonOf, FolderGlyph } from './Folder'
import { Sheet } from './screen'
import { color } from './theme'

/** Pick a folder as in a file manager: subjects, and their topics one step in. Or write a new one. */
export function MoveSheet({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const t = useWords()
  const [name, setName] = useState('')
  const { notes, folders } = get()
  const shelf = shelves(Object.values(notes), folders).filter((s) => s.subject)
  const move = (subject: string, topic: string) => {
    undoable(t('moved'), () => moveNotes(ids, subject, topic))
    onClose()
  }
  const place = (subject: string, topic: string, deep: boolean) => {
    const here = ids.every((id) => notes[id]?.subject === subject && notes[id]?.topic === topic)
    return (
      <Pressable
        key={`${subject}/${topic}`}
        accessibilityRole="button"
        accessibilityState={{ selected: here }}
        onPress={() => move(subject, topic)}
        style={({ pressed }) => ({
          minHeight: 48,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingLeft: deep ? 34 : 8,
          paddingRight: 8,
          borderRadius: 12,
          backgroundColor: pressed ? color.pale : 'transparent',
        })}
      >
        <FolderGlyph tint={deep ? color.sheet : crayonOf(subject)} size={deep ? 22 : 28} />
        <Say voice={deep ? 'text' : 'strong'} numberOfLines={1} style={{ flex: 1 }}>
          {topic || subject}
        </Say>
        {here && <Say voice="small">{t('here')}</Say>}
      </Pressable>
    )
  }
  return (
    <Sheet open title={t('moveTo')} onClose={onClose}>
      <View>
        {shelf.map(({ subject, topics }) => [
          place(subject, '', false),
          ...topics.filter(({ topic }) => topic).map(({ topic }) => place(subject, topic, true)),
        ])}
      </View>
      <Field label={t('newFolder')} placeholder={t('folderName')} value={name} onChangeText={setName} />
      <PencilButton label={t('move')} disabled={!name.trim()} onPress={() => move(name.trim(), '')} />
    </Sheet>
  )
}
