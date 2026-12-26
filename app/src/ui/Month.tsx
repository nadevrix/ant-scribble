import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { dateOf, dayOf, monthGrid } from '../core/dates.ts'
import { language, useWords } from '../words'
import { IconButton, Row, Say } from './basics'
import { color, font } from './theme'

export function Month({
  day,
  onDay,
  marks = {},
}: {
  day: string
  onDay: (day: string) => void
  marks?: Record<string, string>
}) {
  const t = useWords()
  const [first, setFirst] = useState(() => {
    const at = dateOf(day || dayOf(new Date()))
    return new Date(at.getFullYear(), at.getMonth(), 1)
  })
  const weeks = monthGrid(first.getFullYear(), first.getMonth())
  const today = dayOf(new Date())
  const turn = (by: number) => setFirst(new Date(first.getFullYear(), first.getMonth() + by, 1))
  const name = first.toLocaleDateString(language(), { month: 'long', year: 'numeric' })
  return (
    <View>
      <Row style={{ justifyContent: 'space-between' }}>
        <IconButton icon="back" label={t('previous')} onPress={() => turn(-1)} />
        <Say voice="hand" style={{ fontSize: 24 }}>
          {name[0].toUpperCase() + name.slice(1)}
        </Say>
        <IconButton icon="forward" label={t('next')} onPress={() => turn(1)} />
      </Row>
      <View style={{ flexDirection: 'row' }}>
        {weeks[0].map((d) => (
          <Say key={d} voice="small" style={{ flex: 1, textAlign: 'center' }}>
            {dateOf(d).toLocaleDateString(language(), { weekday: 'narrow' })}
          </Say>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0]} style={{ flexDirection: 'row' }}>
          {week.map((d) => {
            const outside = dateOf(d).getMonth() !== first.getMonth()
            const chosen = d === day
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityLabel={dateOf(d).toLocaleDateString(language(), { dateStyle: 'full' })}
                accessibilityState={{ selected: chosen }}
                onPress={() => onDay(d)}
                style={{ flex: 1, height: 48, alignItems: 'center', justifyContent: 'center' }}
              >
                <View
                  style={{
                    width: 40,
                    height: 38,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderTopLeftRadius: 22,
                    borderTopRightRadius: 17,
                    borderBottomLeftRadius: 16,
                    borderBottomRightRadius: 23,
                    borderWidth: chosen || d === today ? 2.2 : 0,
                    borderColor: chosen ? color.ink : color.blue,
                    backgroundColor: chosen ? color.yellow : 'transparent',
                  }}
                >
                  <Say
                    style={{
                      opacity: outside ? 0.4 : 1,
                      fontFamily: chosen || d === today ? font.bold : font.text,
                    }}
                  >
                    {dateOf(d).getDate()}
                  </Say>
                </View>
                <View
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    width: 16,
                    height: 4,
                    borderRadius: 3,
                    backgroundColor: marks[d] ?? 'transparent',
                  }}
                />
              </Pressable>
            )
          })}
        </View>
      ))}
    </View>
  )
}
