// A window around the same app the browser uses. The app travels inside, so notes open without internet.
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { app, BrowserWindow, Menu, net, protocol, session, shell } from 'electron'

const here = path.dirname(fileURLToPath(import.meta.url))
const files = app.isPackaged
  ? path.join(process.resourcesPath, 'app-web')
  : path.join(here, '..', 'server', 'public', 'app')

// Its own address, always the same: that is where the browser engine keeps the notes.
const HOME = 'ant://scribble/app/'
protocol.registerSchemesAsPrivileged([
  { scheme: 'ant', privileges: { standard: true, secure: true, supportFetchAPI: true } },
])

function serve(request) {
  const { host, pathname } = new URL(request.url)
  const wanted = path.normalize(path.join(files, decodeURIComponent(pathname).replace(/^\/app\//, '')))
  const inside = wanted.startsWith(files + path.sep)
  if (host !== 'scribble' || !(inside || wanted === files)) return new Response('', { status: 404 })
  // Screens are not files. Any address without one opens the app, which knows what to show.
  const file = inside && path.extname(wanted) && existsSync(wanted) ? wanted : path.join(files, 'index.html')
  return net.fetch(pathToFileURL(file).href)
}

function open() {
  const window = new BrowserWindow({
    width: 1180,
    height: 800,
    minWidth: 380,
    minHeight: 560,
    backgroundColor: '#f7f9fd',
    icon: path.join(here, 'icon.png'),
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  })
  // Links go to the real browser. Nothing from outside ever loads in this window.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  window.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(HOME)) event.preventDefault()
  })
  // Right click: what every program on a computer offers where there is text.
  window.webContents.on('context-menu', (_, at) => {
    const items = at.isEditable
      ? [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { type: 'separator' }, { role: 'selectAll' }]
      : at.selectionText.trim()
        ? [{ role: 'copy' }]
        : []
    if (items.length) Menu.buildFromTemplate(items).popup({ window })
  })
  // There is no menu bar, so the usual keys are answered here: bigger and smaller letters, and full screen.
  window.webContents.on('before-input-event', (event, key) => {
    if (key.type !== 'keyDown') return
    const zoom = window.webContents.getZoomLevel()
    const control = key.control || key.meta
    if (control && (key.key === '+' || key.key === '='))
      window.webContents.setZoomLevel(Math.min(zoom + 0.5, 3))
    else if (control && key.key === '-') window.webContents.setZoomLevel(Math.max(zoom - 0.5, -2))
    else if (control && key.key === '0') window.webContents.setZoomLevel(0)
    else if (key.key === 'F11') window.setFullScreen(!window.isFullScreen())
    else return
    event.preventDefault()
  })
  window.loadURL(HOME)
}

if (!app.requestSingleInstanceLock()) app.quit()
app.on('second-instance', () => {
  const [window] = BrowserWindow.getAllWindows()
  if (window?.isMinimized()) window.restore()
  window?.focus()
})
app.on('window-all-closed', () => app.quit())

app.setAppUserModelId('dev.nadevrix.antscribble')
Menu.setApplicationMenu(null)
// Not a top-level await: Electron is not ready until this file finishes, so it would wait for itself forever.
app.whenReady().then(() => {
  protocol.handle('ant', serve)
  session.defaultSession.setPermissionRequestHandler((_, permission, answer) =>
    answer(permission === 'notifications' || permission === 'clipboard-sanitized-write'),
  )
  open()
})
