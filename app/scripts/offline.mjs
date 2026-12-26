// Runs after building for the browser. Writes the helper that keeps a copy of the app, so it opens without internet.
import { readdirSync, writeFileSync } from 'node:fs'

const OUT = new URL('../../server/public/app/', import.meta.url)
const files = readdirSync(OUT, { recursive: true, withFileTypes: true })
  .filter((file) => file.isFile() && !/^(sw\.js|metadata\.json|index\.html)$/.test(file.name))
  .map((file) => `/app/${`${file.parentPath}/${file.name}`.slice(OUT.pathname.length).replace(/^\/+/, '')}`)
  .sort()

writeFileSync(
  new URL('sw.js', OUT),
  `// Written by app/scripts/offline.mjs
const FILES = ${JSON.stringify(files, null, 1)}
const PAGE = '/app/'
// The name of a screen can have brackets, and not every browser writes them the same way.
const nameOf = (request) => decodeURI(new URL(request.url).pathname)

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(caches.open('app').then((shelf) => Promise.all([PAGE, ...FILES].map(async (file) => {
    if (file === PAGE || !(await shelf.match(file))) await shelf.add(file)
  }))))
})

self.addEventListener('activate', (event) => {
  // What this version no longer uses is thrown away.
  event.waitUntil(caches.open('app').then(async (shelf) => {
    for (const saved of await shelf.keys()) {
      const file = nameOf(saved)
      if (file !== PAGE && !FILES.includes(file)) await shelf.delete(saved)
    }
    await self.clients.claim()
  }))
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  const file = nameOf(request)
  // The page is always asked for first, so a new version is seen at once. The rest never changes under the same name.
  if (request.mode === 'navigate') event.respondWith(fetch(request).catch(() => caches.match(PAGE)))
  else if (FILES.includes(file)) event.respondWith(caches.match(file).then((saved) => saved ?? fetch(request)))
})
`,
)
console.log(`Works without internet: ${files.length} files`)
