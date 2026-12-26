// Time you can see. The pencil gets shorter as the minutes go by: no numbers to do in your head.
import { useMemo } from 'react'
import Svg, { Path } from 'react-native-svg'
import { draw } from './Sketch'
import { color } from './theme'

export function Pencil({ left, width }: { left: number; width: number }) {
  const body = Math.round(Math.max(0, Math.min(1, left)) * (width - 104))
  const paths = useMemo(() => {
    const base = { stroke: color.ink, strokeWidth: 2.2, roughness: 0.9, fillStyle: 'solid', seed: 4 }
    const end = 48 + body
    return [
      ...draw('M4 9Q3 6 8 6L26 6L26 38L8 38Q3 38 4 34Z', { ...base, fill: color.pink }),
      ...draw('M26 6L48 6L48 38L26 38Z', { ...base, fill: '#c9d3e6' }),
      ...draw(`M48 6L${end} 6L${end} 38L48 38Z`, { ...base, fill: color.yellow }),
      ...draw(`M50 17L${end} 17M50 27L${end} 27`, { ...base, strokeWidth: 1.2 }),
      ...draw(`M${end} 6L${end + 38} 22L${end} 38Z`, { ...base, fill: '#f6dcb4' }),
      ...draw(`M${end + 25} 16.5L${end + 38} 22L${end + 25} 27.5Z`, { ...base, fill: color.ink }),
    ]
  }, [body])
  return (
    <Svg width={width} height={44}>
      {paths.map((p, i) => (
        <Path
          key={`${i}-${p.d.length}`}
          d={p.d}
          stroke={p.stroke}
          strokeWidth={p.strokeWidth}
          fill={p.fill ?? 'none'}
        />
      ))}
    </Svg>
  )
}
