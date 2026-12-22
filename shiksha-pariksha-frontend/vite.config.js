import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => ({
  // Set VITE_BASE_PATH (e.g. /my-app/) when the app is served from a sub-path
  base: loadEnv(mode, process.cwd()).VITE_BASE_PATH || '/abhyas/',
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      '/abhyas-api/api': {
        target: 'http://127.0.0.1:6200',
        changeOrigin: true,
      },
      '/abhyas-api/uploads': {
        target: 'http://127.0.0.1:6200',
        changeOrigin: true,
      },
    },
  },
}))
