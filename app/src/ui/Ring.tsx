import type { ReactNode } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Easing, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { useStore } from '../data/store'
import { draw } from './Sketch'
import { color } from './theme'

const Moving = Animated.createAnimatedComponent(Path)

/** The red pencil that goes around a mistake, drawn while you look. */
export function Ring({
  on,
  children,
  style,
}: {
  on: boolean
  children: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  const still = useStore((s) => s.settings.still)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const drawn = useRef(new Animated.Value(0)).current
  const around = 2 * (size.w + size.h) + 80
  const path = useMemo(() => {
    const { w, h } = size
    if (!w) return ''
    const oval = `M${w * 0.96} ${h * 0.34}C${w * 0.8} ${-h * 0.16} ${w * 0.16} ${-h * 0.12} ${w * 0.03} ${h * 0.4}C${-w * 0.05} ${h * 1.02} ${w * 0.4} ${h * 1.08} ${w * 0.66} ${h * 1.0}C${w * 0.98} ${h * 0.92} ${w * 1.06} ${h * 0.5} ${w * 0.9} ${h * 0.12}`
    return draw(oval, {
      stroke: color.red,
      strokeWidth: 3.4,
      roughness: 0.6,
      seed: 3,
      disableMultiStroke: true,
    })[0].d
  }, [size])
  useEffect(() => {
    if (!on) return drawn.setValue(0)
    Animated.timing(drawn, {
      toValue: 1,
      duration: still ? 0 : 750,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: false,
    }).start()
  }, [on, still, drawn])
  return (
    <View
      style={style}
      onLayout={({ nativeEvent: { layout } }) => setSize({ w: layout.width, h: layout.height })}
    >
      {children}
      <Svg
        width={size.w}
        height={size.h}
        style={[StyleSheet.absoluteFill, { overflow: 'visible', pointerEvents: 'none' }]}
      >
        {on && !!path && (
          <Moving
            d={path}
            stroke={color.red}
            strokeWidth={3.4}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={[around, around]}
            strokeDashoffset={drawn.interpolate({ inputRange: [0, 1], outputRange: [around, 0] })}
          />
        )}
      </Svg>
    </View>
  )
}
