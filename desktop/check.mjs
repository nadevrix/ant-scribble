// Opens the program that was just built and waits until the app is drawn. Run by GitHub before publishing.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

const program = ['release/win-unpacked/Ant Scribble.exe', 'release/linux-unpacked/ant-scribble-desktop'].find(
  existsSync,
)
if (!program) throw new Error('Build it first: npm run build')
const running = spawn(program, ['--remote-debugging-port=9333'], { stdio: 'inherit' })

let page
for (let tries = 0; tries < 40 && !page; tries++) {
  await new Promise((done) => setTimeout(done, 1000))
  const pages = await fetch('http://127.0.0.1:9333/json')
    .then((reply) => reply.json())
    .catch(() => [])
  // The first screen is the welcome: getting there means the files were served and the app started.
  page = pages.find((p) => p.url.endsWith('/app/welcome'))
}
running.kill()
if (!page) throw new Error('The app did not start')
console.log(`Started: ${page.title}, ${page.url}`)
process.exit()
