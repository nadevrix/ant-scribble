import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { dateOf, daysUntil } from '../core/dates.ts'
import { plain } from '../core/plain.ts'
import type { Event, Note } from '../core/types.ts'
import { language, t } from '../words'
import { Say } from './basics'
import { Sketch } from './Sketch'
import { color } from './theme'

export const wrongOnes = (note: Note) =>
  note.exercises.filter((e) => e.comparison?.verdict === 'wrong').length

export function whenOf(event: Event): string {
  const days = daysUntil(event.date)
  const day =
    days === 0
      ? t('today')
      : days === 1
        ? t('tomorrow')
        : days > 1 && days < 8
          ? t('inDays', { n: days })
          : dateOf(event.date).toLocaleDateString(language(), {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            })
  return event.time ? `${day}, ${event.time}` : day
}

export function NoteRow({
  note,
  chosen,
  onPress,
  onHold,
}: {
  note: Note
  chosen?: boolean
  onPress?: () => void
  onHold?: () => void
}) {
  const wrong = wrongOnes(note)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: chosen }}
      onPress={onPress ?? (() => router.push(`/note/${note.id}`))}
      onLongPress={onHold}
      delayLongPress={320}
    >
      {({ pressed }) => (
        <Sketch
          fill={chosen ? color.yellow : pressed ? color.pale : color.sheet}
          fillStyle={chosen ? 'crayon' : 'solid'}
          width={chosen ? 2.6 : 1.6}
          seed={Number(note.id.slice(1)) || 1}
          inner={{ paddingHorizontal: 18, paddingVertical: 13, gap: 2 }}
        >
          <Say voice="strong" numberOfLines={2}>
            {plain(note.title) || t('newPage')}
          </Say>
          {!!note.line && (
            <Say voice="small" numberOfLines={2}>
              {plain(note.line)}
            </Say>
          )}
          {wrong > 0 && (
            <Say voice="hand" tone={color.red} style={{ fontSize: 19 }}>
              {t('mistakes')}
            </Say>
          )}
        </Sketch>
      )}
    </Pressable>
  )
}

export const EmptyLine = ({ text }: { text: string }) => (
  <View style={{ paddingVertical: 10 }}>
    <Say tone={color.soft}>{text}</Say>
  </View>
)
