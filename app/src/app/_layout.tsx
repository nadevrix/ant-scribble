import { AtkinsonHyperlegibleNext_400Regular } from '@expo-google-fonts/atkinson-hyperlegible-next/400Regular'
import { AtkinsonHyperlegibleNext_700Bold } from '@expo-google-fonts/atkinson-hyperlegible-next/700Bold'
import { CabinSketch_700Bold } from '@expo-google-fonts/cabin-sketch/700Bold'
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand/400Regular'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { startBoss } from '../data/boss'
import { keepCopy } from '../data/offline'
import { startReminders } from '../data/reminders'
import { load, useStore } from '../data/store'
import { respectLessMotion } from '../ui/Ant'
import { Bubble } from '../ui/screen'
import { color } from '../ui/theme'

SplashScreen.preventAutoHideAsync()

let started = false
async function start() {
  if (started) return
  started = true
  await load()
  startBoss()
  startReminders()
  respectLessMotion()
  keepCopy()
}

export default function Layout() {
  const [fonts, trouble] = useFonts({
    AtkinsonHyperlegibleNext_400Regular,
    AtkinsonHyperlegibleNext_700Bold,
    CabinSketch_700Bold,
    PatrickHand_400Regular,
  })
  const ready = useStore((s) => s.ready)
  useEffect(() => {
    start().catch((error) => console.warn('start', error))
  }, [])
  const shown = ready && (fonts || trouble)
  useEffect(() => {
    if (shown) SplashScreen.hideAsync()
  }, [shown])
  if (!shown) return null
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: color.paper },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
        <Stack.Screen name="welcome" options={{ animation: 'none' }} />
        <Stack.Screen name="add" options={{ animation: 'slide_from_bottom' }} />
      </Stack>
      <Bubble />
    </SafeAreaProvider>
  )
}
