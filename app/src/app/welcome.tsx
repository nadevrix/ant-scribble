// The first thing anyone sees: not a tour, the app doing its best trick. One touch and it finds a mistake.
import { router } from 'expo-router'
import { useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { plain } from '../core/plain.ts'
import { addExample, example } from '../data/example'
import { changeSettings } from '../data/store'
import { Ant } from '../ui/Ant'
import { buzz, InkLink, PencilButton, Row, Say } from '../ui/basics'
import { Ring } from '../ui/Ring'
import { Screen, Scroll } from '../ui/screen'
import { color, font } from '../ui/theme'
import { useWords } from '../words'

export default function Welcome() {
  const t = useWords()
  const { width } = useWindowDimensions()
  const [state, setState] = useState<'ask' | 'checking' | 'found'>('ask')
  const { exercise } = example()
  const [asked] = exercise.statement.match(/\$.+?\$/) ?? ['']
  const lines = [asked, ...exercise.work.split('\n').slice(1), `= ${exercise.answer}`].map(plain)
  const wrong = lines.findIndex((line) => line.includes('['))
  const enter = (to: '/' | '/add') => {
    changeSettings({ welcomed: true })
    router.replace('/')
    if (to === '/add') router.push('/add')
  }
  const check = () => {
    setState('checking')
    // The answer is a real one, saved. The wait is only long enough to see who is working.
    setTimeout(() => {
      setState('found')
      buzz('found')
    }, 1700)
  }
  const size = Math.min(26, width / 15)
  return (
    <Screen bottom>
      <Scroll style={{ flexGrow: 1, justifyContent: 'center', gap: 20, maxWidth: 520 }}>
        <Say voice="title" style={{ textAlign: 'center', fontSize: 30, lineHeight: 36 }}>
          {state === 'found' ? t('helloFound') : t('hello')}
        </Say>
        <View
          style={{
            backgroundColor: color.sheet,
            borderWidth: 1.5,
            borderColor: color.rule,
            paddingVertical: 14,
            paddingLeft: 44,
            paddingRight: 16,
            transform: [{ rotate: '-1.4deg' }],
            boxShadow: '3px 5px 0 #26262e22',
          }}
        >
          <View
            style={{
              position: 'absolute',
              left: 30,
              top: 0,
              bottom: 0,
              width: 2,
              backgroundColor: color.margin,
            }}
          />
          {lines.map((line, i) => (
            <View
              key={line}
              style={{
                borderBottomWidth: 1.5,
                borderColor: color.rule,
                paddingVertical: 7,
                alignItems: 'flex-start',
              }}
            >
              <Ring on={state === 'found' && i === wrong} style={{ paddingHorizontal: 8, marginLeft: -8 }}>
                <Say
                  style={{ fontFamily: font.hand, fontSize: size, lineHeight: size * 1.35, color: '#2b3a78' }}
                >
                  {line}
                </Say>
              </Ring>
            </View>
          ))}
          {state === 'found' && (
            <View style={{ paddingTop: 10, gap: 2 }}>
              <Say voice="hand" tone={color.red}>
                {plain(exercise.comparison.fix)}
              </Say>
              <Say voice="small" tone={color.ink}>
                {t('exampleWhy')}
              </Say>
            </View>
          )}
        </View>
        <Row style={{ justifyContent: 'center' }}>
          <Ant
            film={state === 'ask' ? 'mascot-wave' : state === 'checking' ? 'engineer-write' : 'mascot-cheer'}
            size={150}
          />
          {state === 'checking' && <Say voice="hand">{t('solving')}…</Say>}
        </Row>
        {state === 'found' ? (
          <>
            <Say style={{ textAlign: 'center' }}>{t('helloWhy')}</Say>
            <PencilButton icon="camera" label={t('addPage')} onPress={() => enter('/add')} />
            <InkLink
              label={t('seeExample')}
              style={{ alignSelf: 'center' }}
              onPress={() => {
                addExample()
                enter('/')
              }}
            />
          </>
        ) : (
          <>
            <PencilButton label={t('helloCheck')} disabled={state === 'checking'} onPress={check} />
            <InkLink label={t('helloSkip')} style={{ alignSelf: 'center' }} onPress={() => enter('/')} />
          </>
        )}
        <Say voice="small" style={{ textAlign: 'center' }}>
          {t('helloAge')}
        </Say>
      </Scroll>
    </Screen>
  )
}
