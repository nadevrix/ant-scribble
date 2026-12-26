import { useState } from 'react'
import { View } from 'react-native'
import { shelves } from '../core/map.ts'
import { get, moveNotes, undoable } from '../data/store'
import { useWords } from '../words'
import { Choice, Field, PencilButton, Say } from './basics'
import { Sheet } from './screen'

/** Pick a folder, or write a new one. */
export function MoveSheet({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const t = useWords()
  const [name, setName] = useState('')
  const { notes, folders } = get()
  const shelf = shelves(Object.values(notes), folders).filter((s) => s.subject)
  const move = (subject: string, topic: string) => {
    undoable(t('moved'), () => moveNotes(ids, subject, topic))
    onClose()
  }
  return (
    <Sheet open title={t('moveTo')} onClose={onClose}>
      {shelf.map(({ subject, topics }) => (
        <View key={subject} style={{ gap: 8 }}>
          <Say voice="strong">{subject}</Say>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {topics.map(({ topic }) => (
              <Choice
                key={topic}
                label={topic || subject}
                chosen={ids.every((id) => notes[id]?.subject === subject && notes[id]?.topic === topic)}
                onPress={() => move(subject, topic)}
              />
            ))}
          </View>
        </View>
      ))}
      <Field label={t('newFolder')} placeholder={t('folderName')} value={name} onChangeText={setName} />
      <PencilButton label={t('move')} disabled={!name.trim()} onPress={() => move(name.trim(), '')} />
    </Sheet>
  )
}
