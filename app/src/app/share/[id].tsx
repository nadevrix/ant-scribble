import { useLocalSearchParams } from 'expo-router'
import { type ComponentRef, useRef } from 'react'
import { View } from 'react-native'
import { plain } from '../../core/plain.ts'
import { sharePicture } from '../../data/files'
import { PUBLIC } from '../../data/server'
import { say, useStore } from '../../data/store'
import { Ant } from '../../ui/Ant'
import { PencilButton, Row, Say } from '../../ui/basics'
import { Ring } from '../../ui/Ring'
import { Header, Screen, Scroll } from '../../ui/screen'
import { color } from '../../ui/theme'
import { useWords } from '../../words'

const SITE = PUBLIC.replace('https://', '')

/** The card someone sends to the group chat: my notebook was wrong, and an ant told me. */
export default function Share() {
  const t = useWords()
  const { id, n } = useLocalSearchParams<{ id: string; n: string }>()
  const exercise = useStore((s) => s.notes[id]?.exercises[Number(n) - 1])
  const card = useRef<ComponentRef<typeof View>>(null)
  if (!exercise?.comparison) {
    return (
      <Screen bottom>
        <Header title={t('nothingFound')} back />
      </Screen>
    )
  }
  const { line, fix, why } = exercise.comparison
  const right = plain(fix || exercise.solution?.answer || '')
  const share = async () => {
    try {
      const text = `${t('shareTitle')}\n${t('shareMine')}: ${plain(line)}\n${t('shareAnts')}: ${right}\n${PUBLIC}`
      if ((await sharePicture(card, text)) === 'copied') say(t('copied'))
    } catch (error) {
      // Closing the share menu without choosing also ends up here.
      console.warn('share', error)
    }
  }
  return (
    <Screen bottom>
      <Header title={t('share')} back />
      <Scroll style={{ maxWidth: 480 }}>
        <View ref={card} collapsable={false} style={{ backgroundColor: color.blue, padding: 24, gap: 16 }}>
          <Say voice="title" tone="#ffffff">
            {t('shareTitle')}
          </Say>
          <View style={{ backgroundColor: color.sheet, padding: 20, gap: 8 }}>
            <Say voice="small">{t('shareMine')}</Say>
            <Ring
              on
              style={{ alignSelf: 'flex-start', paddingHorizontal: 18, paddingVertical: 8, marginLeft: -8 }}
            >
              <Say voice="hand" style={{ fontSize: 24, lineHeight: 32 }}>
                {plain(line)}
              </Say>
            </Ring>
            <Say voice="small" style={{ marginTop: 8 }}>
              {t('shareAnts')}
            </Say>
            <Say
              voice="hand"
              style={{
                fontSize: 26,
                lineHeight: 34,
                backgroundColor: color.green,
                alignSelf: 'flex-start',
                paddingHorizontal: 10,
              }}
            >
              {right}
            </Say>
            <Say>{plain(why)}</Say>
          </View>
          <Row>
            <Ant film="engineer-think" size={76} />
            <View style={{ flex: 1 }}>
              <Say voice="heading" tone="#ffffff">
                Ant Scribble
              </Say>
              <Say voice="small" tone="#ffffff" numberOfLines={1}>
                {SITE}
              </Say>
            </View>
          </Row>
        </View>
        <PencilButton icon="share" label={t('share')} onPress={share} />
      </Scroll>
    </Screen>
  )
}
