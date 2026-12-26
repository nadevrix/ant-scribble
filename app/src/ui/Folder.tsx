// A folder drawn by hand: a tab, a colored back and a white front. Each subject keeps its own crayon.
import { type ReactNode, useMemo, useState } from 'react'
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import type { Options } from 'roughjs/bin/core'
import { draw } from './Sketch'
import { color } from './theme'

const CRAYONS = ['#ffd96b', '#b9cdff', '#c4efa9', '#ffc0cc', '#ffcf9f', '#d9c8ff']

/** The same name always gets the same color, so a folder is found by color before it is read. */
export function crayonOf(name: string) {
  let sum = 0
  for (const letter of name.trim().toLowerCase()) sum = (sum * 31 + letter.codePointAt(0)!) % 9973
  return CRAYONS[sum % CRAYONS.length]
}

/** How far down the white front starts. Content goes below it. */
export const FOLDER_TOP = 30
const TAB = 18

function back(w: number, h: number) {
  const [x0, y0, x1, y1, r] = [3, 3, w - 3, h - 3, 10]
  const yt = y0 + TAB
  const tab = Math.min(Math.max(w * 0.42, 64), 132)
  return `M${x0 + r} ${y0}L${x0 + tab - 16} ${y0}Q${x0 + tab - 7} ${y0} ${x0 + tab} ${yt}L${x1 - r} ${yt}Q${x1} ${yt} ${x1} ${yt + r}L${x1} ${y1 - r}Q${x1} ${y1} ${x1 - r} ${y1}L${x0 + r} ${y1}Q${x0} ${y1} ${x0} ${y1 - r}L${x0} ${y0 + r}Q${x0} ${y0} ${x0 + r} ${y0}Z`
}

function front(w: number, h: number) {
  const [x0, y0, x1, y1, r] = [3, FOLDER_TOP, w - 3, h - 3, 10]
  return `M${x0 + r} ${y0}L${x1 - r} ${y0}Q${x1} ${y0} ${x1} ${y0 + r}L${x1} ${y1 - r}Q${x1} ${y1} ${x1 - r} ${y1}L${x0 + r} ${y1}Q${x0} ${y1} ${x0} ${y1 - r}L${x0} ${y0 + r}Q${x0} ${y0} ${x0 + r} ${y0}Z`
}

function folder(w: number, h: number, tint: string, seed: number, pressed: boolean) {
  if (w < 60 || h < 60) return []
  const pencil: Options = {
    roughness: 1,
    bowing: 0.7,
    seed,
    stroke: color.ink,
    strokeWidth: 2,
    preserveVertices: false,
  }
  const [b, f] = [back(w, h), front(w, h)]
  return [
    { d: b, stroke: 'none', strokeWidth: 0, fill: tint },
    ...draw(b, pencil),
    { d: f, stroke: 'none', strokeWidth: 0, fill: pressed ? color.pale : color.sheet },
    ...draw(f, { ...pencil, seed: seed + 1 }),
  ]
}

export function FolderShape({
  tint,
  seed = 1,
  pressed = false,
  children,
  style,
  inner,
}: {
  tint: string
  seed?: number
  pressed?: boolean
  children?: ReactNode
  style?: StyleProp<ViewStyle>
  inner?: StyleProp<ViewStyle>
}) {
  const [size, setSize] = useState({ w: 0, h: 0 })
  const paths = useMemo(() => folder(size.w, size.h, tint, seed, pressed), [size, tint, seed, pressed])
  return (
    <View
      style={style}
      onLayout={({ nativeEvent: { layout } }) => {
        const [w, h] = [Math.round(layout.width), Math.round(layout.height)]
        if (w !== size.w || h !== size.h) setSize({ w, h })
      }}
    >
      <Svg width={size.w} height={size.h} style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
        {paths.map((p, i) => (
          <Path
            key={`${i}-${p.d.length}`}
            d={p.d}
            stroke={p.stroke}
            strokeWidth={p.strokeWidth}
            fill={p.fill ?? 'none'}
            strokeLinecap="round"
          />
        ))}
      </Svg>
      <View style={[{ paddingTop: FOLDER_TOP }, inner]}>{children}</View>
    </View>
  )
}

/** The small one, for lists and titles. */
export function FolderGlyph({ tint, size = 26 }: { tint: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 26 26">
      <Path
        d="M3 6.5Q3 4.5 5 4.5L10 4.5Q11.4 4.5 12.2 6L13 7.5L21 7.5Q23 7.5 23 9.5L23 19.5Q23 21.5 21 21.5L5 21.5Q3 21.5 3 19.5Z"
        fill={tint}
        stroke={color.ink}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
      <Path d="M3.4 11L22.6 11" stroke={color.ink} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  )
}
