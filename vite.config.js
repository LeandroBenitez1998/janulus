import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const ollamaProxy = {
  '/ollama': {
    target: 'http://127.0.0.1:11434',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/ollama/, ''),
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { proxy: ollamaProxy },
  preview: { proxy: ollamaProxy },
})
