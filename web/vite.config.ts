import { defineConfig } from 'vite'

// The server hands out this folder as it is; /app is the web version of the app, copied in by `npm run build`.
export default defineConfig({
  build: {
    outDir: '../server/public',
    emptyOutDir: true,
    rollupOptions: { input: ['index.html', 'privacy.html'] },
  },
})
