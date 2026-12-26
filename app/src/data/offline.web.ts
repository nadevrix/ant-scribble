/** Keeps a copy of the app in the browser. Written by scripts/offline.mjs when it is built. */
export function keepCopy() {
  if (__DEV__ || !location.protocol.startsWith('http') || !('serviceWorker' in navigator)) return
  navigator.serviceWorker
    .register('/app/sw.js', { scope: '/app' })
    .catch((error) => console.warn('offline', error))
}
