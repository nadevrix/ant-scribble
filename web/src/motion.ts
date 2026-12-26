// One switch for everything that moves. It starts off for people who asked their system for less motion.
type Listener = (moving: boolean) => void
const listeners = new Set<Listener>()
let moving = !matchMedia('(prefers-reduced-motion: reduce)').matches

export const isMoving = () => moving

export function onMotion(listener: Listener) {
  listeners.add(listener)
  listener(moving)
}

export function setMoving(value: boolean) {
  moving = value
  document.documentElement.classList.toggle('still', !moving)
  for (const listener of listeners) listener(moving)
}

/** Runs `draw` once per frame, only while its element is on screen and motion is on. */
export function animate(element: Element, draw: (seconds: number, delta: number) => void) {
  let visible = false
  let frame = 0
  let last = 0
  let clock = 0
  const tick = (now: number) => {
    const delta = Math.min((now - last) / 1000, 0.05)
    last = now
    clock += delta
    draw(clock, delta)
    frame = requestAnimationFrame(tick)
  }
  const update = () => {
    cancelAnimationFrame(frame)
    frame = 0
    if (!visible || !moving || document.hidden) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    update()
  }).observe(element)
  document.addEventListener('visibilitychange', update)
  onMotion(update)
}
