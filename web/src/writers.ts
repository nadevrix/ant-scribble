// The opening: a tangle of scribble comes apart, and the ants that were hiding in it write the title. When the
// letters are done most of them line up and walk down the hole, which is where the rest of the page is.
import { animate, isMoving } from './motion.ts'
import { dice, drawAnt, fit } from './sprites.ts'

interface Ant {
  x: number
  y: number
  heading: number
  speed: number
  size: number
  step: number
  homeX: number
  homeY: number
  leavesAt: number
  wait: number
}

export function startWriters() {
  const page = document.querySelector<HTMLElement>('#top')!
  const canvas = document.querySelector<HTMLCanvasElement>('#writers')!
  const title = page.querySelector<HTMLElement>('h1')!
  const hole = document.querySelector<HTMLElement>('#hole')!
  const pointer = { x: -999, y: -999 }
  let ctx: CanvasRenderingContext2D
  let box: DOMRect
  let ants: Ant[] = []
  let tangle: [number, number][] = []
  let door = { x: 0, y: 0 }
  let began = 0

  /** Places inside the letters, taken from the same font and position the browser uses for the title. */
  function spots(count: number, random: () => number): [number, number][] {
    const ink = document.createElement('canvas')
    ink.width = box.width
    ink.height = box.height
    const pen = ink.getContext('2d', { willReadFrequently: true })!
    const style = getComputedStyle(title)
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    pen.textBaseline = 'alphabetic'
    for (const word of title.querySelectorAll('span')) {
      const at = word.getBoundingClientRect()
      const measure = pen.measureText(word.textContent!)
      const middle = at.top - box.top + at.height / 2
      const height = measure.fontBoundingBoxAscent + measure.fontBoundingBoxDescent
      pen.fillText(word.textContent!, at.left - box.left, middle - height / 2 + measure.fontBoundingBoxAscent)
    }
    const pixels = pen.getImageData(0, 0, ink.width, ink.height).data
    const inside: [number, number][] = []
    for (let y = 0; y < ink.height; y += 4) {
      for (let x = 0; x < ink.width; x += 4)
        if (pixels[(y * ink.width + x) * 4 + 3] > 120) inside.push([x, y])
    }
    return Array.from({ length: count }, () => inside[Math.floor(random() * inside.length)] ?? [0, 0])
  }

  function setup() {
    box = page.getBoundingClientRect()
    ctx = fit(canvas, box.width, box.height)
    const random = dice(7)
    const small = box.width < 700
    const at = title.getBoundingClientRect()
    const cx = at.left - box.left + at.width / 2
    const cy = at.top - box.top + at.height / 2
    tangle = Array.from({ length: 900 }, (_, i) => {
      const t = i / 899
      const a = t * 74
      return [
        cx + Math.sin(a * 1.13) * at.width * (0.16 + 0.32 * Math.sin(a * 0.37) ** 2) + Math.sin(a * 3.7) * 16,
        cy + Math.cos(a * 1.71) * at.height * (0.2 + 0.24 * Math.cos(a * 0.29) ** 2),
      ]
    })
    const count = small ? 130 : 230
    const places = spots(count, random)
    door = { x: hole.offsetLeft + hole.offsetWidth / 2, y: hole.offsetTop + hole.offsetHeight * 0.55 }
    ants = places.map(([homeX, homeY], i) => {
      const [x, y] = tangle[Math.floor(random() * tangle.length)]
      return {
        x,
        y,
        homeX,
        homeY,
        heading: random() * Math.PI * 2,
        speed: 150 + random() * 190,
        size: (small ? 21 : 31) * (0.8 + random() * 0.45),
        step: random() * 9,
        leavesAt: i % 8 === 0 ? Number.POSITIVE_INFINITY : 3.1 + random() * 7,
        wait: random() * 0.35,
      }
    })
    began = 0
    if (!isMoving()) title.classList.add('written')
  }

  function scribble(alpha: number, upTo: number) {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.strokeStyle = '#26262e'
    ctx.lineWidth = 3
    ctx.lineJoin = 'round'
    ctx.beginPath()
    for (const [x, y] of tangle.slice(0, Math.ceil(tangle.length * upTo))) ctx.lineTo(x, y)
    ctx.stroke()
    ctx.restore()
  }

  function draw(clock: number, delta: number) {
    if (!began) began = clock
    const t = clock - began
    ctx.clearRect(0, 0, box.width, box.height)
    if (t < 1.7) scribble(1 - Math.max(0, t - 0.7), Math.max(0, 1 - Math.max(0, t - 0.55) * 0.9))
    if (t > 1.15) title.classList.add('written')

    for (const ant of ants) {
      const leaving = t > ant.leavesAt
      const goalX = leaving ? door.x : ant.homeX
      const goalY = leaving ? door.y : ant.homeY
      let dx = goalX - ant.x
      let dy = goalY - ant.y
      const far = Math.hypot(dx, dy)
      if (leaving && far < 12) continue
      const px = ant.x - pointer.x
      const py = ant.y - pointer.y
      const near = Math.hypot(px, py)
      const scared = near < 90
      if (scared) {
        dx = px * 6
        dy = py * 6
      }
      const moving = t > 0.45 + ant.wait && (far > 5 || scared)
      if (moving) {
        // Real ants never walk straight.
        const wish = Math.atan2(dy, dx) + Math.sin(clock * 5 + ant.homeX) * (far > 40 ? 0.45 : 0.1)
        const turn = Math.atan2(Math.sin(wish - ant.heading), Math.cos(wish - ant.heading))
        ant.heading += turn * Math.min(1, delta * 11)
        const pace = Math.min(leaving ? ant.speed * 0.55 : ant.speed * 1.5, far * 4 + 30) * (scared ? 1.6 : 1)
        ant.x += Math.cos(ant.heading) * pace * delta
        ant.y += Math.sin(ant.heading) * pace * delta
        ant.step += pace * delta * 0.16
      }
      const shrink = leaving ? Math.min(1, far / 60) : 1
      drawAnt(ctx, ant.x, ant.y, ant.heading, ant.size * shrink, ant.step)
    }
  }

  document.fonts.load('700 100px "Cabin Sketch"').then(() => {
    setup()
    animate(page, draw)
    let width = innerWidth
    addEventListener('resize', () => {
      if (innerWidth === width) return // a phone hiding its address bar is not a new page
      width = innerWidth
      setup()
    })
  })
  page.addEventListener('pointermove', (event) => {
    pointer.x = event.clientX - page.getBoundingClientRect().left
    pointer.y = event.clientY - page.getBoundingClientRect().top
  })
  page.addEventListener('pointerleave', () => {
    pointer.x = pointer.y = -999
  })
}
