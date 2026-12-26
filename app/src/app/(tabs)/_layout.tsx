import { Redirect, router, Tabs } from 'expo-router'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStore } from '../../data/store'
import { Icon, type IconName, Say } from '../../ui/basics'
import { Sketch } from '../../ui/Sketch'
import { color, useWide } from '../../ui/theme'
import { useWords, type Word } from '../../words'

const TABS: Record<string, { icon: IconName; word: Word }> = {
  index: { icon: 'now', word: 'now' },
  folders: { icon: 'folder', word: 'folders' },
  teacher: { icon: 'teacher', word: 'teacher' },
  calendar: { icon: 'calendar', word: 'calendar' },
}

export default function TabsLayout() {
  const welcomed = useStore((s) => s.settings.welcomed)
  const wide = useWide()
  if (!welcomed) return <Redirect href="/welcome" />
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: wide ? 'left' : 'bottom',
        sceneStyle: { backgroundColor: color.paper },
      }}
      tabBar={({ state, navigateToTab }) => (
        <Bar
          wide={wide}
          here={state.routes[state.index].name}
          go={(name) => navigateToTab(state.routes.find((r) => r.name === name)!.key)}
        />
      )}
    >
      {Object.keys(TABS).map((name) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
  )
}

function Bar({ wide, here, go }: { wide: boolean; here: string; go: (name: string) => void }) {
  const t = useWords()
  const insets = useSafeAreaInsets()
  const tab = (name: string) => {
    const { icon, word } = TABS[name]
    const active = here === name
    return (
      <Pressable
        key={name}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        onPress={() => go(name)}
        style={{
          flex: wide ? undefined : 1,
          minHeight: 58,
          flexDirection: wide ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: wide ? 'flex-start' : 'center',
          gap: wide ? 14 : 2,
          paddingHorizontal: wide ? 14 : 0,
        }}
      >
        <Icon name={icon} size={26} tone={active ? color.blue : color.ink} />
        <View>
          <Say
            voice={wide ? 'text' : 'small'}
            numberOfLines={1}
            tone={active ? color.blue : color.ink}
            style={{ fontSize: wide ? 18 : 13, lineHeight: wide ? 24 : 17 }}
          >
            {t(word)}
          </Say>
          <View
            style={{
              height: 3,
              borderRadius: 3,
              backgroundColor: active ? color.blue : 'transparent',
              transform: [{ rotate: '-1.5deg' }],
            }}
          />
        </View>
      </Pressable>
    )
  }
  const add = (
    <Pressable
      key="add"
      accessibilityRole="button"
      accessibilityLabel={t('addPage')}
      onPress={() => router.push('/add')}
      style={wide ? { marginVertical: 14 } : { width: 72, alignItems: 'center', justifyContent: 'center' }}
    >
      {({ pressed }) => (
        <Sketch
          fill={color.yellow}
          raised={!pressed}
          seed={12}
          inner={{
            minWidth: 58,
            height: 52,
            paddingHorizontal: 14,
            flexDirection: 'row',
            gap: 12,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="camera" size={28} />
          {wide && (
            <Say voice="strong" numberOfLines={1}>
              {t('newPage')}
            </Say>
          )}
        </Sketch>
      )}
    </Pressable>
  )
  const [a, b, c, d] = Object.keys(TABS)
  return (
    <View
      style={
        wide
          ? {
              width: 250,
              padding: 18,
              paddingTop: 26,
              borderRightWidth: 2,
              borderColor: color.rule,
              backgroundColor: color.sheet,
            }
          : {
              flexDirection: 'row',
              backgroundColor: color.sheet,
              paddingTop: 4,
              paddingHorizontal: 4,
              paddingBottom: insets.bottom + 4,
              borderTopWidth: 1.5,
              borderColor: color.rule,
            }
      }
    >
      {wide ? (
        <>
          <Say voice="title" style={{ paddingHorizontal: 14, marginBottom: 6 }}>
            Ant Scribble
          </Say>
          {add}
          {[a, b, c, d].map(tab)}
        </>
      ) : (
        [tab(a), tab(b), add, tab(c), tab(d)]
      )}
    </View>
  )
}
