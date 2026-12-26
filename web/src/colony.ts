// Everything below the page. The earth is drawn with thousands of short pencil strokes, the chambers and tunnels
// are left as bare paper, and their shape follows the text, so it works on any screen.
import { animate } from './motion.ts'
import { dice, drawAnt, fit } from './sprites.ts'

type Point = [number, number]
interface Tunnel {
  points: Point[]
  length: number
}

const INK = '#26262e'

function blob(x: number, y: number, w: number, h: number, random: () => number): Point[] {
  const rough = Math.min(1, h / 160)
  const bumps = Array.from({ length: 5 }, () => [
    random() * 6.28,
    2 + Math.floor(random() * 6),
    (2 + random() * 5) * rough,
  ])
  // A rounded box with a corner of fixed size: tall rooms on a phone must not bite the text.
  const r = Math.min(w * 0.3, h * 0.42, 130)
  const sides: [number, number, number][] = [
    [x + w - r, y + r, -Math.PI / 2],
    [x + w - r, y + h - r, 0],
    [x + r, y + h - r, Math.PI / 2],
    [x + r, y + r, Math.PI],
  ]
  const outline: Point[] = []
  sides.forEach(([cx, cy, start], side) => {
    for (let i = 0; i <= 9; i++) {
      const a = start + (i / 9) * (Math.PI / 2)
      outline.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
    }
    const [nx, ny, next] = sides[(side + 1) % 4]
    const [fromX, fromY] = outline.at(-1)!
    const toX = nx + Math.cos(next) * r
    const toY = ny + Math.sin(next) * r
    for (let i = 1; i < 12; i++)
      outline.push([fromX + ((toX - fromX) * i) / 12, fromY + ((toY - fromY) * i) / 12])
  })
  return outline.map(([px, py], i) => {
    const a = (i / outline.length) * Math.PI * 2
    const bump = bumps.reduce((sum, [phase, waves, size]) => sum + Math.sin(a * waves + phase) * size, 0)
    const dx = px - (x + w / 2)
    const dy = py - (y + h / 2)
    const far = Math.hypot(dx / w, dy / h) || 1
    return [px + (dx / w / far) * bump, py + (dy / h / far) * bump]
  })
}

function tunnel(from: Point, to: Point, bend: number, random: () => number): Tunnel {
  const [x1, y1] = from
  const [x2, y2] = to
  const middle = (y1 + y2) / 2
  const points: Point[] = []
  const phase = random() * 6
  for (let i = 0; i <= 40; i++) {
    const t = i / 40
    const u = 1 - t
    const bx = u ** 3 * x1 + 3 * u * u * t * (x1 + bend) + 3 * u * t * t * (x2 - bend) + t ** 3 * x2
    const by = u ** 3 * y1 + 3 * u * u * t * middle + 3 * u * t * t * middle + t ** 3 * y2
    points.push([bx + Math.sin(t * 9 + phase) * 6 * Math.sin(t * Math.PI), by])
  }
  let length = 0
  for (let i = 1; i < points.length; i++)
    length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
  return { points, length }
}

export function startColony() {
  const ground = document.querySelector<HTMLElement>('#ground')!
  const soil = document.querySelector<HTMLCanvasElement>('#soil')!
  const walkers = document.querySelector<HTMLCanvasElement>('#walkers')!
  let tunnels: Tunnel[] = []
  let ctx: CanvasRenderingContext2D
  let width = 0
  let screen = 0

  function trace(pen: CanvasRenderingContext2D, points: Point[], shift = 0, close = false) {
    pen.beginPath()
    points.forEach(([x, y], i) => {
      const dx = Math.sin(i * 1.7 + shift * 9) * shift
      const dy = Math.cos(i * 1.3 + shift * 5) * shift
      if (i) pen.lineTo(x + dx, y + dy)
      else pen.moveTo(x + dx, y + dy)
    })
    if (close) pen.closePath()
  }

  function build() {
    const random = dice(21)
    const box = ground.getBoundingClientRect()
    width = box.width
    const height = box.height
    const narrow = width < 760
    const pen = fit(soil, width, height, 9_000_000)

    const rooms = [...ground.querySelectorAll<HTMLElement>('.chamber')].map((room) => {
      const at = room.getBoundingClientRect()
      return { x: at.left - box.left, y: at.top - box.top, w: at.width, h: at.height }
    })
    const shapes = rooms.map((r) => blob(r.x, r.y, r.w, r.h, random))

    tunnels = [tunnel([width / 2, -30], [width / 2, rooms[0].y + 14], narrow ? 10 : 60, random)]
    for (let i = 1; i < rooms.length; i++) {
      const a = rooms[i - 1]
      const b = rooms[i]
      const side = i % 2 ? 0.34 : 0.66
      const from: Point = [a.x + a.w * side, a.y + a.h - 14]
      const to: Point = [b.x + b.w * (i % 2 ? 0.42 : 0.58), b.y + 14]
      tunnels.push(tunnel(from, to, (i % 2 ? -1 : 1) * (narrow ? 26 : 130), random))
    }

    // Earth: patches of parallel strokes, the way a pencil fills a big area. More layers as it gets deeper.
    pen.lineCap = 'round'
    pen.strokeStyle = INK
    const cell = narrow ? 30 : 36
    for (let y = -cell; y < height + cell; y += cell * 0.78) {
      for (let x = -cell; x < width + cell; x += cell * 0.86) {
        const layers = random() < 0.25 + (y / height) * 0.75 ? 2 : 1
        const lean = Math.sin(x * 0.0031 + y * 0.0017) * 0.8
        for (let layer = 0; layer < layers; layer++) {
          const angle = lean + (layer ? 1.35 : 0) + (random() - 0.5) * 0.5
          const cos = Math.cos(angle)
          const sin = Math.sin(angle)
          const cx = x + random() * cell * 0.5
          const cy = y + random() * cell * 0.5
          pen.globalAlpha = 0.3 + random() * 0.28 + (y / height) * 0.12
          pen.lineWidth = 1 + random() * 0.9
          pen.beginPath()
          for (let line = -3; line <= 3; line++) {
            const side = line * 5.4 + (random() - 0.5) * 2
            const half = cell * (0.42 + random() * 0.24)
            const sx = cx - sin * side
            const sy = cy + cos * side
            pen.moveTo(sx - cos * half, sy - sin * half)
            pen.quadraticCurveTo(sx - sin * 2, sy + cos * 2, sx + cos * half, sy + sin * half)
          }
          pen.stroke()
        }
      }
    }
    // Pebbles
    for (let i = 0; i < height / 70; i++) {
      const stone = blob(random() * width, random() * height, 18 + random() * 46, 14 + random() * 26, random)
      pen.globalCompositeOperation = 'destination-out'
      pen.globalAlpha = 1
      trace(pen, stone, 0, true)
      pen.fill()
      pen.globalCompositeOperation = 'source-over'
      pen.globalAlpha = 0.85
      pen.lineWidth = 2
      pen.stroke()
    }

    // Walls first, wider; then the inside is erased and the paper shows through.
    const wide = narrow ? 42 : 58
    pen.lineJoin = 'round'
    pen.globalAlpha = 0.9
    for (const shift of [1.2, 3]) {
      pen.lineWidth = wide + 5
      for (const way of tunnels) {
        trace(pen, way.points, shift)
        pen.stroke()
      }
      pen.lineWidth = 4.5
      for (const shape of shapes) {
        trace(pen, shape, shift, true)
        pen.stroke()
      }
    }
    pen.globalCompositeOperation = 'destination-out'
    pen.globalAlpha = 1
    pen.lineWidth = wide
    for (const way of tunnels) {
      trace(pen, way.points, 1.2)
      pen.stroke()
    }
    for (const shape of shapes) {
      trace(pen, shape, 0.6, true)
      pen.fill()
    }
    pen.globalCompositeOperation = 'source-over'

    screen = innerHeight
    ctx = fit(walkers, width, screen, 3_000_000)
  }

  function draw(clock: number) {
    // The canvas is only as tall as the screen and rides along with it.
    const top = -ground.getBoundingClientRect().top
    const offset = Math.min(Math.max(top, 0), ground.offsetHeight - screen)
    walkers.style.transform = `translateY(${offset}px)`
    ctx.clearRect(0, 0, width, screen)
    tunnels.forEach((way, n) => {
      const ys = way.points
      if (ys.at(-1)![1] < offset - 40 || ys[0][1] > offset + screen + 40) return
      const count = Math.max(4, Math.round(way.length / 58))
      for (let i = 0; i < count; i++) {
        const down = i % 3 !== 0
        const pace = 34 + ((i * 7) % 5) * 5
        const run = ((i / count) * way.length + clock * pace) % way.length
        const t = (down ? run : way.length - run) / way.length
        const at = t * (ys.length - 1)
        const k = Math.min(Math.floor(at), ys.length - 2)
        const f = at - k
        const [x1, y1] = ys[k]
        const [x2, y2] = ys[k + 1]
        let heading = Math.atan2(y2 - y1, x2 - x1)
        const lane = (down ? 11 : -12) + Math.sin(clock * 2 + i * 2.1) * 3
        const x = x1 + (x2 - x1) * f - Math.sin(heading) * lane
        const y = y1 + (y2 - y1) * f + Math.cos(heading) * lane - offset
        if (!down) heading += Math.PI
        const fade = Math.min(1, t * 9, (1 - t) * 9)
        const size = 34 * fade
        drawAnt(ctx, x, y, heading + Math.sin(clock * 3 + i + n) * 0.12, size, clock * 14 + i * 2)
        // Going down they carry a scrap of page; coming back they are empty.
        if (down && i % 2 === 0 && fade > 0.6)
          scrap(x + Math.cos(heading) * 17, y + Math.sin(heading) * 17, heading, i)
      }
    })
  }

  function scrap(x: number, y: number, heading: number, i: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(heading + 0.3 + (i % 3) * 0.4)
    ctx.fillStyle = i % 4 ? '#fff' : '#ffc20a'
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.rect(-7, -5.5, 14, 11)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-4.5, 0)
    ctx.quadraticCurveTo(-2, -4, 0, 0)
    ctx.quadraticCurveTo(2, 4, 4.5, 0)
    ctx.stroke()
    ctx.restore()
  }

  document.fonts.ready.then(() => {
    build()
    draw(0)
    animate(ground, draw)
    let timer = 0
    new ResizeObserver(() => {
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        build()
        draw(0)
      }, 160)
    }).observe(ground)
  })
}
