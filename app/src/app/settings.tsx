import { router } from 'expo-router'
import { type ReactNode, useEffect, useState } from 'react'
import { Linking, Platform, View } from 'react-native'
import type { Remind } from '../core/types.ts'
import { eraseAll, exportAll, importAll } from '../data/backup'
import { allowReminders, remindersAllowed } from '../data/reminders'
import { SERVER } from '../data/server'
import { changeSettings, say, useStore } from '../data/store'
import { Choice, Field, InkLink, PencilButton, Row, Say } from '../ui/basics'
import { PlanPart } from '../ui/PlanPart'
import { Header, Screen, Scroll, Sheet } from '../ui/screen'
import { color } from '../ui/theme'
import { language, useWords, type Word } from '../words'

const REMIND: [Remind, Word][] = [
  ['next', 'remindNext'],
  ['priority', 'remindPriority'],
  ['all', 'remindAll'],
  ['none', 'remindNone'],
]

export default function SettingsScreen() {
  const t = useWords()
  const settings = useStore((s) => s.settings)
  const [allowed, setAllowed] = useState(true)
  const [erasing, setErasing] = useState(false)
  useEffect(() => {
    remindersAllowed().then(setAllowed)
  }, [])
  const attempt = (work: () => Promise<unknown>) => work().catch(() => say(t('failed')))
  const number = (text: string) => Number(text.replace(',', '.'))
  return (
    <Screen bottom>
      <Header title={t('settings')} back />
      <Scroll style={{ gap: 30 }}>
        <PlanPart />
        <Part title={t('language')}>
          <Row>
            <Choice
              label="English"
              chosen={language() === 'en'}
              onPress={() => changeSettings({ lang: 'en' })}
            />
            <Choice
              label="Español"
              chosen={language() === 'es'}
              onPress={() => changeSettings({ lang: 'es' })}
            />
          </Row>
        </Part>
        <Part title={t('reminders')}>
          <Say>{t('remindersWhy')}</Say>
          {!allowed && (
            <PencilButton
              icon="bell"
              label={t('remindersAsk')}
              onPress={async () => {
                const yes = await allowReminders()
                setAllowed(yes)
                changeSettings({ asked: true })
                if (!yes) say(t('remindersOff'))
              }}
            />
          )}
          {REMIND.map(([value, word]) => (
            <Choice
              key={value}
              wide
              label={t(word)}
              chosen={settings.remind === value}
              onPress={() => changeSettings({ remind: value })}
            />
          ))}
          {Platform.OS === 'web' && <Say voice="small">{t('remindersWeb')}</Say>}
          <Say voice="small">{`${t('quiet')}. ${t('quietHours', { from: settings.quietFrom, to: settings.quietTo })}`}</Say>
          <Row style={{ flexWrap: 'wrap' }}>
            {[
              [21, 6],
              [22, 7],
              [23, 8],
              [0, 9],
            ].map(([from, to]) => (
              <Choice
                key={from}
                label={`${from}:00 – ${to}:00`}
                chosen={settings.quietFrom === from && settings.quietTo === to}
                onPress={() => changeSettings({ quietFrom: from, quietTo: to })}
              />
            ))}
          </Row>
        </Part>
        <Part title={t('gradesScale')}>
          <Row>
            <Field
              style={{ flex: 1 }}
              label={t('scale')}
              defaultValue={String(settings.max)}
              keyboardType="decimal-pad"
              onChangeText={(x) => number(x) > 0 && changeSettings({ max: number(x) })}
            />
            <Field
              style={{ flex: 1 }}
              label={t('passWith')}
              defaultValue={String(settings.pass)}
              keyboardType="decimal-pad"
              onChangeText={(x) => number(x) > 0 && changeSettings({ pass: number(x) })}
            />
          </Row>
        </Part>
        <Part title={t('motion')}>
          <Row>
            <Choice
              label={t('on')}
              chosen={!settings.still}
              onPress={() => changeSettings({ still: false })}
            />
            <Choice
              label={t('off')}
              chosen={settings.still}
              onPress={() => changeSettings({ still: true })}
            />
          </Row>
        </Part>
        <Part title={t('yourData')}>
          <Say>{t('dataWhy')}</Say>
          <PencilButton quiet label={t('exportAll')} onPress={() => attempt(exportAll)} />
          <PencilButton
            quiet
            label={t('importAll')}
            onPress={() =>
              attempt(async () => {
                const count = await importAll()
                if (count === null) say(t('importBad'))
                else if (count) say(t('imported', { n: count }))
              })
            }
          />
          <InkLink label={t('eraseAll')} tone={color.red} onPress={() => setErasing(true)} />
        </Part>
        <Part title={t('about')}>
          <Say>{t('aboutBody')}</Say>
          <InkLink label={t('privacy')} onPress={() => Linking.openURL(`${SERVER}/privacy.html`)} />
          <Say voice="small">Icons: Streamline Freehand (CC BY 4.0). 3D ant: mujtaba-io (CC0).</Say>
        </Part>
      </Scroll>
      <Sheet open={erasing} title={t('eraseAll')} onClose={() => setErasing(false)}>
        <Say>{t('eraseSure')}</Say>
        <InkLink
          label={t('eraseAll')}
          tone={color.red}
          onPress={async () => {
            await eraseAll()
            setErasing(false)
            say(t('erased'))
            router.dismissTo('/')
          }}
        />
        <PencilButton label={t('cancel')} onPress={() => setErasing(false)} />
      </Sheet>
    </Screen>
  )
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={{ gap: 12 }}>
    <Say voice="heading">{title}</Say>
    {children}
  </View>
)
