// Rows the lists share: a note, an empty line, and how a date is said.
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { dateOf, daysUntil } from '../core/dates.ts'
import { plain } from '../core/plain.ts'
import type { Event, Note } from '../core/types.ts'
import { language, t } from '../words'
import { Icon, Say } from './basics'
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
  picking,
  onPress,
  onHold,
}: {
  note: Note
  chosen?: boolean
  /** Shows a box to tick, like the file manager of a phone */
  picking?: boolean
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
          // A flat color when chosen: crayon strokes behind the text made it hard to read.
          fill={chosen || pressed ? color.pale : color.sheet}
          width={chosen ? 2.6 : 1.6}
          seed={Number(note.id.slice(1)) || 1}
          inner={{
            paddingHorizontal: 16,
            paddingVertical: 13,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
          }}
        >
          {picking ? (
            <View
              style={{
                width: 26,
                height: 26,
                borderRadius: 8,
                borderWidth: 2,
                borderColor: color.ink,
                backgroundColor: chosen ? color.ink : color.sheet,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {chosen && (
                <Say voice="strong" tone={color.sheet} style={{ fontSize: 16, lineHeight: 20 }}>
                  ✓
                </Say>
              )}
            </View>
          ) : (
            <Icon name="paper" size={24} tone={color.soft} />
          )}
          <View style={{ flex: 1, gap: 2 }}>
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
                {wrong === 1 ? t('mistakes') : t('mistakesCount', { n: wrong })}
              </Say>
            )}
          </View>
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
