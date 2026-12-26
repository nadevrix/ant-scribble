import { Redirect, Tabs } from 'expo-router'
import { useStore } from '../../data/store'
import { Bar, TABS } from '../../ui/Bar'
import { color, useWide } from '../../ui/theme'

export default function TabsLayout() {
  const welcomed = useStore((s) => s.settings.welcomed)
  const wide = useWide()
  if (!welcomed) return <Redirect href="/welcome" />
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.paper } }}
      // On a computer the column at the side belongs to the whole app, so it is drawn one level up.
      tabBar={({ state, navigateToTab }) =>
        wide ? null : (
          <Bar
            wide={false}
            here={state.routes[state.index].name}
            go={(name) => navigateToTab(state.routes.find((r) => r.name === name)!.key)}
          />
        )
      }
    >
      {Object.keys(TABS).map((name) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
  )
}
