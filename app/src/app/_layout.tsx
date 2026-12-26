import { AtkinsonHyperlegibleNext_400Regular } from '@expo-google-fonts/atkinson-hyperlegible-next/400Regular'
import { AtkinsonHyperlegibleNext_700Bold } from '@expo-google-fonts/atkinson-hyperlegible-next/700Bold'
import { CabinSketch_700Bold } from '@expo-google-fonts/cabin-sketch/700Bold'
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand/400Regular'
import { useFonts } from 'expo-font'
import { Stack, usePathname } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { Platform, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { startBoss } from '../data/boss'
import { keepCopy } from '../data/offline'
import { refreshPlan } from '../data/pass'
import { startReminders } from '../data/reminders'
import { load, useStore } from '../data/store'
import { respectLessMotion } from '../ui/Ant'
import { Bar, goTo, placeOf } from '../ui/Bar'
import { PencilButton, Say } from '../ui/basics'
import { Bubble } from '../ui/screen'
import { color, useWide } from '../ui/theme'
import { t } from '../words'

SplashScreen.preventAutoHideAsync()

/**
 * In a browser two tabs would each keep their own copy of the notebook and write over each other.
 * The first tab holds a lock for as long as it lives; a second one is told to step aside.
 */
function alone(take: boolean): Promise<boolean> {
  if (Platform.OS !== 'web' || !navigator.locks) return Promise.resolve(true)
  return new Promise((answer) => {
    let mine = false
    navigator.locks
      .request('ant-scribble', take ? { steal: true } : { ifAvailable: true }, (lock) => {
        mine = !!lock
        answer(mine)
        return lock ? new Promise(() => {}) : undefined
      })
      // The lock is only lost when another tab takes the notebook over: this one starts again and steps aside.
      .catch(() => (mine ? location.reload() : answer(true)))
  })
}

let starting: Promise<boolean> | undefined
/**
 * Starts once, whoever asks and however many times. False means another tab has the notebook.
 * take: the student chose to go on in this tab, so the other one lets go.
 */
function start(take = false): Promise<boolean> {
  if (starting && !take) return starting
  starting = (async () => {
    if (!(await alone(take))) return false
    await load()
    startBoss()
    startReminders()
    respectLessMotion()
    keepCopy()
    refreshPlan()
    return true
  })()
  return starting
}

export default function Layout() {
  const [fonts, trouble] = useFonts({
    AtkinsonHyperlegibleNext_400Regular,
    AtkinsonHyperlegibleNext_700Bold,
    CabinSketch_700Bold,
    PatrickHand_400Regular,
  })
  const ready = useStore((s) => s.ready)
  const welcomed = useStore((s) => s.settings.welcomed)
  const wide = useWide()
  const path = usePathname()
  const [twice, setTwice] = useState(false)
  useEffect(() => {
    start()
      .then((mine) => setTwice(!mine))
      .catch((error) => console.warn('start', error))
  }, [])
  const shown = (ready || twice) && (fonts || trouble)
  useEffect(() => {
    if (shown) SplashScreen.hideAsync()
  }, [shown])
  if (!shown) return null
  if (twice) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 30,
          backgroundColor: color.paper,
        }}
      >
        <Say voice="title" style={{ textAlign: 'center' }}>
          Ant Scribble
        </Say>
        <Say style={{ textAlign: 'center', maxWidth: 420, marginTop: 12, marginBottom: 20 }}>
          {t('openElsewhere')}
        </Say>
        <PencilButton
          label={t('useHere')}
          onPress={() =>
            start(true)
              .then((mine) => setTwice(!mine))
              .catch((error) => console.warn('start', error))
          }
        />
      </View>
    )
  }
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: color.paper }}>
        {/* On a computer the way around stays in sight on every screen, also inside a note. */}
        {wide && welcomed && path !== '/welcome' && <Bar wide here={placeOf(path)} go={goTo} />}
        <View style={{ flex: 1 }}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: color.paper },
              animation: wide ? 'none' : 'slide_from_right',
            }}
          >
            <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
            <Stack.Screen name="welcome" options={{ animation: 'none' }} />
            <Stack.Screen name="add" options={{ animation: wide ? 'none' : 'slide_from_bottom' }} />
          </Stack>
        </View>
      </View>
      <Bubble />
    </SafeAreaProvider>
  )
}
