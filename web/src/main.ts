import './styles.css'
import { STORES } from './beta.ts'
import { startColony } from './colony.ts'
import { startLanguage, t } from './language.ts'
import { isMoving, onMotion, setMoving } from './motion.ts'
import { startWriters } from './writers.ts'

startLanguage()

const button = document.querySelector<HTMLButtonElement>('#motion')!
button.addEventListener('click', () => setMoving(!isMoving()))
const label = () => {
  button.textContent = isMoving() ? t('pause') : t('play')
  button.setAttribute('aria-pressed', String(!isMoving()))
}
onMotion(label)
document.addEventListener('languagechange', label)

// The drawn ants are animated pictures; with motion off they become their first drawing.
const pictures = [...document.querySelectorAll<HTMLImageElement>('img[data-ant]')]
onMotion((moving) => {
  for (const img of pictures) img.dataset.wanted = `/ants/${moving ? '' : 'still/'}${img.dataset.ant}.webp`
  for (const img of pictures) if (img.dataset.near) img.src = img.dataset.wanted!
})
const near = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue
      const img = target as HTMLImageElement
      img.dataset.near = 'yes'
      img.src = img.dataset.wanted!
      near.unobserve(img)
    }
  },
  { rootMargin: '400px' },
)
for (const img of pictures) near.observe(img)

// Rooms wake up when you get to them.
const wake = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) entry.target.classList.toggle('awake', entry.isIntersecting)
  },
  { threshold: 0.35 },
)
for (const room of document.querySelectorAll('.chamber')) wake.observe(room)

// The mascot follows the cursor with its eyes: fifteen drawings, one for each direction.
const mascot = document.querySelector<HTMLElement>('#mascot')!
addEventListener('pointermove', (event) => {
  if (!isMoving() || event.pointerType === 'touch' || scrollY > innerHeight) return
  const at = mascot.getBoundingClientRect()
  const x = (event.clientX - at.left - at.width / 2) / (innerWidth * 0.32)
  const y = (event.clientY - at.top - at.height * 0.3) / (innerHeight * 0.3)
  const column = Math.round(Math.max(-1, Math.min(1, x)) * 2) + 2
  const row = Math.round(Math.max(-1, Math.min(1, y))) + 1
  mascot.style.backgroundPosition = `${column * 25}% ${row * 50}%`
})

startWriters()
startColony()

for (const [id, address] of Object.entries(STORES)) {
  const row = document.getElementById(id)
  if (!row || !address) continue
  row.hidden = false
  row.querySelector('a')?.setAttribute('href', address)
}
