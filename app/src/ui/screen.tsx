// The frame of every screen: the notebook header, the ruled page, the sheet that comes up from below and the bubble
// that offers undo.
import { router } from 'expo-router'
import { type ReactNode, useEffect, useRef } from 'react'
import {
  Animated,
  ImageBackground,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStore } from '../data/store'
import { t } from '../words'
import { Icon, InkLink, Say } from './basics'
import { Sketch } from './Sketch'
import { COLUMN, color, font, useWide } from './theme'

// The same two drawings as the website: the ruled sheet of the cover and the pencilled earth of the anthill.
const RULED = require('../../assets/rule.png')
const EARTH = require('../../assets/soil.webp')
/** Without a size the browser draws the picture once, at its own size, instead of covering the whole area. */
const WHOLE = { width: '100%', height: '100%' } as const

/** The top of every screen: a strip of notebook with the red margin. */
export function Header({
  title,
  back,
  backLabel,
  children,
}: {
  title: string
  back?: boolean
  /** Where going back leads, when it is worth saying */
  backLabel?: string
  children?: ReactNode
}) {
  return (
    <View style={{ borderBottomWidth: 2, borderColor: color.rule }}>
      <View
        style={{
          width: '100%',
          minHeight: 62,
          paddingLeft: MARGIN,
          paddingRight: 8,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <View style={{ width: 2, alignSelf: 'stretch', backgroundColor: color.margin }} />
        <View style={{ flex: 1, paddingVertical: 8 }}>
          {back && (
            <Pressable
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              style={{
                alignSelf: 'flex-start',
                minHeight: 28,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Icon name="back" size={15} tone={color.blue} />
              <Say voice="small" tone={color.blue} style={{ fontFamily: font.bold }}>
                {backLabel ?? t('back')}
              </Say>
            </Pressable>
          )}
          {back ? (
            <Say voice="heading" numberOfLines={2}>
              {title}
            </Say>
          ) : (
            // A stroke of highlighter under the name of the place, as on a notebook cover.
            <View style={{ alignSelf: 'flex-start' }}>
              <View
                style={{
                  position: 'absolute',
                  left: -6,
                  right: -10,
                  bottom: 3,
                  height: 13,
                  borderRadius: 7,
                  backgroundColor: color.pale,
                  transform: [{ rotate: '-1.2deg' }],
                }}
              />
              <Say voice="title" numberOfLines={1}>
                {title}
              </Say>
            </View>
          )}
        </View>
        {children}
      </View>
    </View>
  )
}

/** How far from the edge the red margin of the notebook runs. Titles and boxes line up to its right. */
const MARGIN = 11

export function Screen({ children, bottom }: { children: ReactNode; bottom?: boolean }) {
  const wide = useWide()
  const page = (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
      {children}
    </KeyboardAvoidingView>
  )
  return (
    <SafeAreaView
      edges={bottom ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: color.paper }}
    >
      {wide ? (
        // On a computer the page lies on the earth of the anthill, as on the website, instead of floating in white.
        <ImageBackground source={EARTH} resizeMode="repeat" style={{ flex: 1 }} imageStyle={WHOLE}>
          <View
            style={{
              flex: 1,
              width: '100%',
              maxWidth: COLUMN + 5,
              alignSelf: 'center',
              backgroundColor: color.paper,
              borderLeftWidth: 2.5,
              borderRightWidth: 2.5,
              borderColor: color.ink,
            }}
          >
            {page}
          </View>
        </ImageBackground>
      ) : (
        page
      )}
    </SafeAreaView>
  )
}

export function Scroll({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
      {/* A sheet of a notebook: ruled lines and the red margin. They scroll with what is written on them. */}
      <ImageBackground source={RULED} resizeMode="repeat" style={{ flexGrow: 1 }} imageStyle={WHOLE}>
        <View
          style={{
            position: 'absolute',
            left: MARGIN,
            top: 0,
            bottom: 0,
            width: 2,
            backgroundColor: color.margin,
            pointerEvents: 'none',
          }}
        />
        <View
          style={[
            { padding: 20, paddingBottom: 40, gap: 18, width: '100%', maxWidth: COLUMN, alignSelf: 'center' },
            style,
          ]}
        >
          {children}
        </View>
      </ImageBackground>
    </ScrollView>
  )
}

/** A sheet of paper that comes up from below. */
export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const insets = useSafeAreaInsets()
  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityLabel={t('close')}
          onPress={onClose}
          style={{ position: 'absolute', inset: 0, backgroundColor: '#26262e88' }}
        />
        <View
          style={{
            backgroundColor: color.paper,
            borderTopWidth: 3,
            borderColor: color.ink,
            maxHeight: '88%',
            width: '100%',
            maxWidth: COLUMN,
            alignSelf: 'center',
            paddingBottom: insets.bottom,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingLeft: 20,
              paddingRight: 16,
              paddingTop: 8,
            }}
          >
            <Say voice="heading" style={{ flex: 1 }}>
              {title}
            </Say>
            <InkLink label={t('close')} onPress={onClose} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 20, paddingTop: 10, gap: 16 }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

/** What just happened, with a way back. */
export function Bubble() {
  const bubble = useStore((s) => s.bubble)
  const insets = useSafeAreaInsets()
  const up = useRef(new Animated.Value(0)).current
  useEffect(() => {
    up.setValue(0)
    Animated.spring(up, { toValue: 1, useNativeDriver: true, speed: 22, bounciness: 7 }).start()
  }, [bubble?.id])
  if (!bubble) return null
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: insets.bottom + 92,
        alignItems: 'center',
        opacity: up,
        transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
        pointerEvents: 'box-none',
      }}
    >
      <Sketch
        fill={color.ink}
        style={{ maxWidth: 520 }}
        inner={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 18,
          paddingHorizontal: 20,
          paddingVertical: 6,
        }}
      >
        <Say tone={color.sheet} style={{ flexShrink: 1, paddingVertical: 8 }}>
          {bubble.text}
        </Say>
        {bubble.undo && <InkLink label={t('undo')} tone={color.yellow} onPress={bubble.undo} />}
      </Sketch>
    </Animated.View>
  )
}
