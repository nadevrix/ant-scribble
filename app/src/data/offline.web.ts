/** Registers the service worker that keeps a copy of the app in the browser. scripts/offline.mjs writes that worker after each build. */
export function keepCopy() {
  if (__DEV__ || !location.protocol.startsWith('http') || !('serviceWorker' in navigator)) return
  navigator.serviceWorker
    .register('/app/sw.js', { scope: '/app' })
    .catch((error) => console.warn('offline', error))
}
