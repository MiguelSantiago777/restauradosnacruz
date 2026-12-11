import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Em desenvolvimento a API Django roda em :8000 e o Vite faz proxy de /api e /media.
// Os três sites podem ser abertos por subdomínio local (store.localhost:5173)
// ou por caminho (localhost:5173/store) — veja src/lib/sites.js.
export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: ['.localhost'],
    proxy: {
      '/api': 'http://127.0.0.1:8000',
      '/media': 'http://127.0.0.1:8000',
    },
  },
})
