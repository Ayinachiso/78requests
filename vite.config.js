import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    // GitHub Pages serves this repository beneath /78requests/; local and Vercel
    // builds stay at the domain root.
    base: process.env.GITHUB_PAGES === 'true' ? '/78requests/' : '/',
    plugins: [react()],
    // Keep local browser requests same-origin; Vite forwards them to ASP.NET.
    server: {
      proxy: {
        '/api': {
          target: env.VITE_API_BASE_URL || 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
  }
})
