import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const devProxy = {
  '/ollama': {
    target: 'http://127.0.0.1:11434',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/ollama/, ''),
  },
  '/api': {
    target: 'http://127.0.0.1:3001',
    changeOrigin: true,
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { proxy: devProxy },
  preview: { proxy: devProxy },
})
