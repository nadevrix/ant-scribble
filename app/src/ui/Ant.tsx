// The ants. Each one is a short film drawn in pencil; with motion off, only its first drawing is shown.
import { Image } from 'expo-image'
import { useEffect, useRef } from 'react'
import { AccessibilityInfo, Animated, Easing, useWindowDimensions, View } from 'react-native'
import { changeSettings, useStore } from '../data/store'
import { color } from './theme'

const FILMS = {
  'mascot-idle': [
    require('../../assets/ants/mascot-idle.webp'),
    require('../../assets/ants/still/mascot-idle.webp'),
  ],
  'mascot-wave': [
    require('../../assets/ants/mascot-wave.webp'),
    require('../../assets/ants/still/mascot-wave.webp'),
  ],
  'mascot-think': [
    require('../../assets/ants/mascot-think.webp'),
    require('../../assets/ants/still/mascot-think.webp'),
  ],
  'mascot-cheer': [
    require('../../assets/ants/mascot-cheer.webp'),
    require('../../assets/ants/still/mascot-cheer.webp'),
  ],
  'mascot-write': [
    require('../../assets/ants/mascot-write.webp'),
    require('../../assets/ants/still/mascot-write.webp'),
  ],
  'mascot-oops': [
    require('../../assets/ants/mascot-oops.webp'),
    require('../../assets/ants/still/mascot-oops.webp'),
  ],
  'mascot-walk': [
    require('../../assets/ants/mascot-walk.webp'),
    require('../../assets/ants/still/mascot-walk.webp'),
  ],
  'teacher-idle': [
    require('../../assets/ants/teacher-idle.webp'),
    require('../../assets/ants/still/teacher-idle.webp'),
  ],
  'teacher-think': [
    require('../../assets/ants/teacher-think.webp'),
    require('../../assets/ants/still/teacher-think.webp'),
  ],
  'engineer-write': [
    require('../../assets/ants/engineer-write.webp'),
    require('../../assets/ants/still/engineer-write.webp'),
  ],
  'engineer-think': [
    require('../../assets/ants/engineer-think.webp'),
    require('../../assets/ants/still/engineer-think.webp'),
  ],
  'organizer-walk': [
    require('../../assets/ants/organizer-walk.webp'),
    require('../../assets/ants/still/organizer-walk.webp'),
  ],
  'organizer-carry': [
    require('../../assets/ants/organizer-carry.webp'),
    require('../../assets/ants/still/organizer-carry.webp'),
  ],
  'literary-write': [
    require('../../assets/ants/literary-write.webp'),
    require('../../assets/ants/still/literary-write.webp'),
  ],
  'literary-think': [
    require('../../assets/ants/literary-think.webp'),
    require('../../assets/ants/still/literary-think.webp'),
  ],
}
export type Film = keyof typeof FILMS

export function Ant({ film, size = 160 }: { film: Film; size?: number }) {
  const still = useStore((s) => s.settings.still)
  return (
    <Image
      source={FILMS[film][still ? 1 : 0]}
      style={{ width: size, height: size }}
      contentFit="contain"
      accessible={false}
      cachePolicy="memory-disk"
    />
  )
}

/** People who asked their phone for less motion get still ants from the first moment. */
export function respectLessMotion() {
  AccessibilityInfo.isReduceMotionEnabled().then((less) => less && changeSettings({ still: true }))
}

/** The anthill at the foot of the screen: one ant per note. Six walk at most, the phone has other things to do. */
export function Walkers({ count }: { count: number }) {
  const { width } = useWindowDimensions()
  const still = useStore((s) => s.settings.still)
  const shown = Math.min(count, 6)
  return (
    <View
      accessible={false}
      style={{
        height: 52,
        overflow: 'hidden',
        borderBottomWidth: 2.5,
        borderColor: color.ink,
        pointerEvents: 'none',
      }}
    >
      {Array.from({ length: shown }, (_, i) => (
        <Walker key={`${i}-${width}`} place={i} of={shown} width={width} still={still} />
      ))}
    </View>
  )
}

function Walker({ place, of, width, still }: { place: number; of: number; width: number; still: boolean }) {
  const at = useRef(new Animated.Value(0)).current
  const size = 46 - (place % 3) * 5
  useEffect(() => {
    if (still) return
    const time = (width + 120) * (26 + (place % 4) * 5)
    const start = ((place + 0.3) / of) % 1
    // First lap from where it stands, then whole laps, so they do not all come in at once.
    at.setValue(start)
    const first = Animated.timing(at, {
      toValue: 1,
      duration: time * (1 - start),
      easing: Easing.linear,
      useNativeDriver: true,
    })
    const rest = Animated.loop(
      Animated.timing(at, { toValue: 1, duration: time, easing: Easing.linear, useNativeDriver: true }),
    )
    first.start(({ finished }) => {
      if (!finished) return
      at.setValue(0)
      rest.start()
    })
    return () => {
      first.stop()
      rest.stop()
    }
  }, [at, of, place, still, width])
  const x = at.interpolate({ inputRange: [0, 1], outputRange: [-60, width + 60] })
  return (
    <Animated.View
      style={{
        position: 'absolute',
        bottom: -3,
        transform: [{ translateX: still ? ((place + 0.5) / of) * width - 20 : x }],
      }}
    >
      <Ant film="mascot-walk" size={size} />
    </Animated.View>
  )
}
