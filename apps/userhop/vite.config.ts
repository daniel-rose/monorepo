import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Fixed: tauri.conf.json's devUrl points here.
const DEV_PORT = 1420

const config = defineConfig({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  server: {
    port: DEV_PORT,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  build: {
    // The WKWebView of macOS 13, the oldest macOS UserHop supports.
    target: 'safari16',
  },
})

export default config
