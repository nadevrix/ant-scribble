import { router } from 'expo-router'
import { type ReactNode, useEffect, useRef } from 'react'
import {
  Animated,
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
import { InkLink, Say } from './basics'
import { Sketch } from './Sketch'
import { COLUMN, color } from './theme'

/** The top of every screen: a strip of notebook with the red margin. */
export function Header({ title, back, children }: { title: string; back?: boolean; children?: ReactNode }) {
  return (
    <View style={{ borderBottomWidth: 2, borderColor: color.rule }}>
      <View
        style={{
          width: '100%',
          maxWidth: COLUMN + 40,
          alignSelf: 'center',
          minHeight: 62,
          paddingLeft: 20,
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
              style={{ alignSelf: 'flex-start', minHeight: 26, justifyContent: 'center' }}
            >
              <Say voice="small" tone={color.blue} style={{ textDecorationLine: 'underline' }}>
                {t('back')}
              </Say>
            </Pressable>
          )}
          <Say voice={back ? 'heading' : 'title'} numberOfLines={2}>
            {title}
          </Say>
        </View>
        {children}
      </View>
    </View>
  )
}

export function Screen({ children, bottom }: { children: ReactNode; bottom?: boolean }) {
  return (
    <SafeAreaView
      edges={bottom ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: color.paper }}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

export function Scroll({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        { padding: 20, paddingBottom: 40, gap: 18, width: '100%', maxWidth: COLUMN, alignSelf: 'center' },
        style,
      ]}
    >
      {children}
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
