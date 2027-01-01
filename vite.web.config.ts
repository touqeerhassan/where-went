import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'

// The web app (app.wherewent.site): sign-in, connecting the extension, and the
// team pages. A static SPA that talks to Supabase directly.
//   npm run dev:web     -> http://localhost:5174
//   npm run build:web:prod -> dist-web/, deployed by Cloudflare Pages (docs/deploy.md)
export default defineConfig(({ mode }) => ({
  root: resolve(import.meta.dirname, 'web'),
  envDir: import.meta.dirname,
  publicDir: resolve(import.meta.dirname, 'web/public'),
  plugins: [react(), tailwindcss()],
  define: { __WW_DEV__: JSON.stringify(mode === 'development') },
  server: { port: 5174, strictPort: true },
  preview: { port: 5174 },
  build: { outDir: resolve(import.meta.dirname, 'dist-web'), emptyOutDir: true },
}))
