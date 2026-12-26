// The way around the app: a strip at the bottom of a phone, a column at the side of a computer.
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useWords, type Word } from '../words'
import { Icon, type IconName, Say } from './basics'
import { Sketch } from './Sketch'
import { color } from './theme'

export const TABS: Record<string, { icon: IconName; word: Word }> = {
  index: { icon: 'now', word: 'now' },
  folders: { icon: 'folder', word: 'folders' },
  teacher: { icon: 'teacher', word: 'teacher' },
  calendar: { icon: 'calendar', word: 'calendar' },
}

/** Which place of the bar a screen belongs to. A note is inside its folder. */
export function placeOf(path: string): string {
  if (path === '/' || path === '') return 'index'
  if (/^\/(folders?|note|share)\b/.test(path)) return 'folders'
  return path.split('/')[1] ?? ''
}

/** From any screen, on a computer: close what is open on top and go to that place. */
export function goTo(name: string) {
  if (router.canDismiss()) router.dismissAll()
  router.navigate(name === 'index' ? '/' : (`/${name}` as never))
}

export function Bar({ wide, here, go }: { wide: boolean; here: string; go: (name: string) => void }) {
  const t = useWords()
  const insets = useSafeAreaInsets()
  const tab = (name: string, icon: IconName, word: Word) => {
    const active = here === name
    return (
      <Pressable
        key={name}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        onPress={() => go(name)}
        style={({ pressed }) => ({
          flex: wide ? undefined : 1,
          minHeight: wide ? 52 : 58,
          flexDirection: wide ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: wide ? 'flex-start' : 'center',
          gap: wide ? 14 : 2,
          paddingHorizontal: wide ? 14 : 0,
          borderRadius: 14,
          backgroundColor: wide && (active || pressed) ? color.pale : 'transparent',
        })}
      >
        <Icon name={icon} size={26} tone={active && !wide ? color.blue : color.ink} />
        <View>
          <Say
            voice={wide ? (active ? 'strong' : 'text') : 'small'}
            numberOfLines={1}
            tone={active && !wide ? color.blue : color.ink}
            style={{ fontSize: wide ? 18 : 13, lineHeight: wide ? 24 : 17 }}
          >
            {t(word)}
          </Say>
          {!wide && (
            <View
              style={{
                height: 3,
                borderRadius: 3,
                backgroundColor: active ? color.blue : 'transparent',
                transform: [{ rotate: '-1.5deg' }],
              }}
            />
          )}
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
  const tabs = Object.entries(TABS).map(([name, { icon, word }]) => tab(name, icon, word))
  if (!wide) {
    return (
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: color.sheet,
          paddingTop: 4,
          paddingHorizontal: 4,
          paddingBottom: insets.bottom + 4,
          borderTopWidth: 1.5,
          borderColor: color.rule,
        }}
      >
        {[tabs[0], tabs[1], add, tabs[2], tabs[3]]}
      </View>
    )
  }
  return (
    <View
      style={{
        width: 250,
        padding: 18,
        paddingTop: 26,
        gap: 4,
        borderRightWidth: 2,
        borderColor: color.rule,
        backgroundColor: color.sheet,
      }}
    >
      <Say voice="title" style={{ paddingHorizontal: 14, marginBottom: 6 }}>
        Ant Scribble
      </Say>
      {add}
      {tabs}
      <View style={{ flex: 1 }} />
      {tab('settings', 'settings', 'settings')}
    </View>
  )
}
