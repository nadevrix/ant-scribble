// The small pieces every screen uses: text, buttons, fields, choices and icons.
import * as Haptics from 'expo-haptics'
import { type ReactNode, useState } from 'react'
import {
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  Text,
  TextInput,
  type TextInputProps,
  type TextProps,
  View,
  type ViewStyle,
} from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { PATHS } from './icon-paths'
import { Sketch } from './Sketch'
import { color, font } from './theme'

type Voice = 'title' | 'heading' | 'text' | 'strong' | 'small' | 'hand'
const VOICES = {
  title: { fontFamily: font.sketch, fontSize: 32, lineHeight: 36 },
  // The sketched letters are for the big names only: at this size they turn gray and hard to read.
  heading: { fontFamily: font.bold, fontSize: 20, lineHeight: 26 },
  text: { fontFamily: font.text, fontSize: 17, lineHeight: 25 },
  strong: { fontFamily: font.bold, fontSize: 17, lineHeight: 24 },
  small: { fontFamily: font.text, fontSize: 15, lineHeight: 21 },
  hand: { fontFamily: font.hand, fontSize: 21, lineHeight: 26 },
} as const

export function Say({ voice = 'text', tone, style, ...rest }: TextProps & { voice?: Voice; tone?: string }) {
  const heading = voice === 'title' || voice === 'heading'
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      style={[{ color: tone ?? (voice === 'small' ? color.soft : color.ink) }, VOICES[voice], style]}
      {...rest}
    />
  )
}

export type IconName = keyof typeof PATHS

export function Icon({
  name,
  size = 24,
  tone = color.ink,
}: {
  name: IconName
  size?: number
  tone?: string
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {PATHS[name].map((d) => (
        <Path key={d.slice(0, 24)} d={d} fill={tone} />
      ))}
    </Svg>
  )
}

/** Vibration only for things that matter. If everything shakes, nothing does. */
export function buzz(kind: 'found' | 'done') {
  if (Platform.OS === 'web') return
  const type =
    kind === 'done' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning
  Haptics.notificationAsync(type).catch(() => {})
}

/** The yellow one. At most one per screen: it is what the screen is for. */
export function PencilButton({
  label,
  icon,
  onPress,
  style,
  disabled,
  quiet,
}: {
  label: string
  icon?: IconName
  onPress: () => void
  style?: StyleProp<ViewStyle>
  disabled?: boolean
  /** White instead of yellow, for the second choice */
  quiet?: boolean
}) {
  const [down, setDown] = useState(false)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      style={[
        { opacity: disabled ? 0.45 : 1, transform: down ? [{ translateX: 2 }, { translateY: 2 }] : [] },
        style,
      ]}
    >
      <Sketch
        fill={quiet ? color.sheet : color.yellow}
        raised={!down}
        seed={label.length + 3}
        inner={{
          minHeight: 52,
          paddingHorizontal: 22,
          paddingVertical: 12,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
        }}
      >
        {icon && <Icon name={icon} />}
        <Say voice="strong" style={{ textAlign: 'center', flexShrink: 1 }}>
          {label}
        </Say>
      </Sketch>
    </Pressable>
  )
}

export function InkLink({
  label,
  onPress,
  tone = color.blue,
  style,
}: {
  label: string
  onPress: () => void
  tone?: string
  style?: StyleProp<ViewStyle>
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={6}
      style={[{ minHeight: 44, justifyContent: 'center' }, style]}
    >
      {({ pressed }) => (
        <Say
          voice="strong"
          tone={tone}
          style={{ textDecorationLine: 'underline', opacity: pressed ? 0.5 : 1 }}
        >
          {label}
        </Say>
      )}
    </Pressable>
  )
}

export function IconButton({
  icon,
  label,
  tone,
  size = 26,
  style,
  ...rest
}: PressableProps & {
  icon: IconName
  label: string
  tone?: string
  size?: number
  style?: StyleProp<ViewStyle>
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }, style]}
      {...rest}
    >
      {({ pressed }) => (
        <View style={{ opacity: pressed ? 0.4 : 1 }}>
          <Icon name={icon} size={size} tone={tone} />
        </View>
      )}
    </Pressable>
  )
}

/** One of several options. The chosen one is colored with crayon and says so to screen readers. */
export function Choice({
  label,
  chosen,
  onPress,
  wide,
}: {
  label: string
  chosen: boolean
  onPress: () => void
  wide?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: chosen }}
      onPress={onPress}
      style={wide && { alignSelf: 'stretch' }}
    >
      <Sketch
        fill={chosen ? color.yellow : color.sheet}
        fillStyle={chosen ? 'solid' : undefined}
        width={chosen ? 2.6 : 1.4}
        seed={label.length}
        inner={{ minHeight: 46, paddingHorizontal: 16, paddingVertical: 9, justifyContent: 'center' }}
      >
        <Say voice={chosen ? 'strong' : 'text'}>{label}</Say>
      </Sketch>
    </Pressable>
  )
}

export function Field({
  label,
  style,
  multiline,
  ...rest
}: TextInputProps & { label?: string; style?: StyleProp<ViewStyle> }) {
  const [focused, setFocused] = useState(false)
  return (
    <View style={[{ gap: 4 }, style]}>
      {label && <Say voice="small">{label}</Say>}
      <Sketch fill={color.sheet} width={focused ? 3 : 1.5} stroke={focused ? color.blue : color.ink} seed={7}>
        <TextInput
          accessibilityLabel={label ?? rest.placeholder}
          placeholderTextColor={color.soft}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          {...rest}
          onFocus={(e) => {
            setFocused(true)
            rest.onFocus?.(e)
          }}
          onBlur={(e) => {
            setFocused(false)
            rest.onBlur?.(e)
          }}
          style={[
            VOICES.text,
            { color: color.ink, minHeight: multiline ? 130 : 50, paddingHorizontal: 15, paddingVertical: 11 },
            Platform.OS === 'web' && ({ outlineStyle: 'none' } as object),
          ]}
        />
      </Sketch>
    </View>
  )
}

export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>{children}</View>
)

/** A line of a notebook in handwriting. The little numbers borrow another font: in this one, ¹ looks like a comma. */
export function Handwritten({ line, size, tone = '#2b3a78' }: { line: string; size: number; tone?: string }) {
  return (
    <Text style={{ fontFamily: font.hand, fontSize: size, lineHeight: size * 1.35, color: tone }}>
      {line.split(/([⁰¹²³⁴-⁹₀-₉]+)/).map((part, i) =>
        i % 2 ? (
          <Text key={i} style={{ fontFamily: font.text }}>
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </Text>
  )
}
