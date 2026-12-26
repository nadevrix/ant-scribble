// A box drawn by hand. The strokes come from roughjs, which only does the math; react-native-svg draws them.
import { type ReactNode, useMemo, useState } from 'react'
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import type { Options } from 'roughjs/bin/core'
import { RoughGenerator } from 'roughjs/bin/generator'
import { color } from './theme'

const generator = new RoughGenerator()

export interface SketchLook {
  fill?: string
  /** solid: flat color. crayon: strokes that show the paper through. */
  fillStyle?: 'solid' | 'crayon'
  stroke?: string
  width?: number
  seed?: number
  /** A second box behind, moved a little: it makes something look like it can be pressed. */
  raised?: boolean
}

function rounded(x: number, y: number, w: number, h: number, r: number) {
  const s = Math.min(r, w / 2, h / 2)
  return `M${x + s} ${y}L${x + w - s} ${y}Q${x + w} ${y} ${x + w} ${y + s}L${x + w} ${y + h - s}Q${x + w} ${y + h} ${x + w - s} ${y + h}L${x + s} ${y + h}Q${x} ${y + h} ${x} ${y + h - s}L${x} ${y + s}Q${x} ${y} ${x + s} ${y}Z`
}

export function draw(path: string, options: Options) {
  return generator.toPaths(generator.path(path, options))
}

function box(w: number, h: number, look: SketchLook) {
  const { fill, fillStyle = 'solid', stroke = color.ink, width = 2.2, seed = 1, raised } = look
  const pad = 3
  const drop = raised ? 4 : 0
  const [iw, ih] = [w - pad * 2 - drop, h - pad * 2 - drop]
  if (iw < 8 || ih < 8) return []
  const shape = rounded(pad, pad, iw, ih, 12)
  const base: Options = {
    roughness: 1.1,
    bowing: 0.8,
    seed,
    stroke,
    strokeWidth: width,
    preserveVertices: false,
  }
  const paths = []
  if (raised) {
    const behind = rounded(pad + drop, pad + drop, iw, ih, 12)
    paths.push(...draw(behind, { ...base, fill: stroke, fillStyle: 'solid', roughness: 0.6 }))
  }
  if (fill) {
    // The filling goes first and never leaves the outline, so text on top stays easy to read.
    paths.push({ d: shape, stroke: 'none', strokeWidth: 0, fill: fillStyle === 'solid' ? fill : color.sheet })
    if (fillStyle === 'crayon') {
      const strokes: Options = {
        ...base,
        stroke: 'none',
        fill,
        fillStyle: 'hachure',
        hachureGap: 5,
        fillWeight: 2.6,
        hachureAngle: -38,
      }
      paths.push(...draw(shape, strokes))
    }
  }
  paths.push(...draw(shape, base))
  return paths
}

export function Sketch({
  children,
  style,
  inner,
  ...look
}: SketchLook & { children?: ReactNode; style?: StyleProp<ViewStyle>; inner?: StyleProp<ViewStyle> }) {
  const [size, setSize] = useState({ w: 0, h: 0 })
  const { fill, fillStyle, stroke, width, seed, raised } = look
  const paths = useMemo(
    () => box(size.w, size.h, { fill, stroke, width, seed, raised, fillStyle }),
    [size, fill, stroke, width, seed, raised, fillStyle],
  )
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
      <View style={[raised && { marginRight: 4, marginBottom: 4 }, inner]}>{children}</View>
    </View>
  )
}
