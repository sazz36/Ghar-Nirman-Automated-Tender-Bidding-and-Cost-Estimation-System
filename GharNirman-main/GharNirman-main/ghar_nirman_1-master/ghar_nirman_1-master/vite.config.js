import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Plugin to set COOP headers for Firebase Auth popup support
const coopHeadersPlugin = () => {
  return {
    name: 'coop-headers',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        res.setHeader('Cross-Origin-Opener-Policy', 'unsafe-none')
        res.setHeader('Cross-Origin-Embedder-Policy', 'unsafe-none')
        next()
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        res.setHeader('Cross-Origin-Opener-Policy', 'unsafe-none')
        res.setHeader('Cross-Origin-Embedder-Policy', 'unsafe-none')
        next()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), coopHeadersPlugin()],
  server: {
    // Explicitly set host and port for dev server; this helps HMR's WS client connect reliably
    host: process.env.VITE_HOST || true, // true -> accept network connections (0.0.0.0)
    port: Number(process.env.VITE_PORT) || 5173,
    strictPort: false,
    proxy: {
      "/api": "http://localhost:5000",
    },
    // HMR configuration - if your browser cannot connect to the default WS endpoint,
    // you can override it using env vars: VITE_HMR_PROTOCOL, VITE_HMR_HOST, VITE_HMR_PORT
    // Turn off HMR if explicitly requested via env var
    hmr: process.env.VITE_DISABLE_HMR === 'true' ? false : {
      protocol: process.env.VITE_HMR_PROTOCOL || 'ws',
      host: process.env.VITE_HMR_HOST || 'localhost',
      port: Number(process.env.VITE_HMR_PORT) || Number(process.env.VITE_PORT) || 5173,
    },
  },
})
