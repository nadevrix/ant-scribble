// The little ant seen from above: nine drawings side by side, facing up.
export const FRAMES = 9
const CELL = 96

export const antSheet = new Image()
antSheet.src = '/ants/march.webp'

export function drawAnt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  heading: number,
  size: number,
  step: number,
) {
  if (!antSheet.complete || !antSheet.naturalWidth) return
  const frame = Math.floor(step) % FRAMES
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(heading + Math.PI / 2)
  ctx.drawImage(antSheet, frame * CELL, 0, CELL, CELL, -size / 2, -size / 2, size, size)
  ctx.restore()
}

/** Makes a canvas match its box without using more memory than a phone can spare. */
export function fit(canvas: HTMLCanvasElement, width: number, height: number, budget = 7_000_000) {
  const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(budget / Math.max(width * height, 1)))
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  return ctx
}

/** Same seed, same drawing: a resize must not change the anthill. */
export function dice(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
