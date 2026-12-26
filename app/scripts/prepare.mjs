// Writes the two files that carry pictures inside the code: the icons, and the fonts of the paper with the KaTeX styles.
// Run it after changing the lists below:  node scripts/prepare.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const find = createRequire(import.meta.url).resolve
const read = (name) => readFileSync(find(name))

const ICONS = {
  now: 'creativity-idea-bulb',
  folder: 'office-folder',
  teacher: 'conversation-chat',
  calendar: 'calendar-date',
  camera: 'camera',
  gallery: 'drawer-image',
  paper: 'notes-paper',
  settings: 'settings-cog',
  trash: 'delete-bin-2',
  pencil: 'edit-pencil',
  search: 'search-magnifier',
  share: 'share-forward',
  add: 'add-sign-bold',
  close: 'remove-delete-sign-bold',
  send: 'send-email-paper-plane-1',
  bell: 'alert-alarm-bell',
  grades: 'accounting-calculator',
  clock: 'time-clock-circle',
}
const set = JSON.parse(read('@iconify-json/streamline-freehand/icons.json'))
const paths = Object.entries(ICONS).map(([name, icon]) => {
  const body = set.icons[icon]?.body
  if (!body) throw new Error(`There is no icon ${icon}`)
  const shapes = [...body.matchAll(/ d="([^"]+)"/g)].map((match) => match[1])
  return `  ${name}: ${JSON.stringify(shapes)},`
})
// The collection has no plain arrows, so these two are ours.
paths.push(
  "  back: ['M15.6 3.2C12.3 6 9.3 8.8 6.4 11.9c2.8 3.1 5.8 6.1 9.1 8.9l1.4-1.5c-2.8-2.4-5.3-4.8-7.6-7.4 2.4-2.6 5-5 7.8-7.3z'],",
  "  forward: ['M8.4 3.2c3.3 2.8 6.3 5.6 9.2 8.7-2.8 3.1-5.8 6.1-9.1 8.9l-1.4-1.5c2.8-2.4 5.3-4.8 7.6-7.4-2.4-2.6-5-5-7.8-7.3z'],",
)
writeFileSync(
  new URL('../src/ui/icon-paths.ts', import.meta.url),
  `// Made by scripts/prepare.mjs. Icons: Streamline Freehand (CC BY 4.0).\nexport const PATHS = {\n${paths.join('\n')}\n}\n`,
)

const font = (path) => `url(data:font/woff2;base64,${read(path).toString('base64')}) format('woff2')`
const NEEDED = [
  'Main-Regular',
  'Main-Bold',
  'Math-Italic',
  'AMS-Regular',
  'Size1-Regular',
  'Size2-Regular',
  'Size3-Regular',
  'Size4-Regular',
]
let katex = read('katex/dist/katex.min.css').toString()
katex = katex.replace(/@font-face\{[^}]*\}/g, (face) => {
  const name = NEEDED.find((n) => face.includes(`KaTeX_${n}.woff2`))
  return name ? face.replace(/src:[^}]*/, `src:${font(`katex/dist/fonts/KaTeX_${name}.woff2`)}`) : ''
})
const text =
  '@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2'
const hand = '@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2'
const fonts = `@font-face{font-family:Paper;font-weight:200 800;src:${font(text)}}@font-face{font-family:Hand;src:${font(hand)}}`
writeFileSync(
  new URL('../src/ui/paper-fonts.ts', import.meta.url),
  `// Made by scripts/prepare.mjs: KaTeX and the two fonts of the paper, so formulas work without internet.\nexport const FONTS =\n  ${JSON.stringify(fonts + katex)}\n`,
)
