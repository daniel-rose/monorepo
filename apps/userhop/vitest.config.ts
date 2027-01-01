import react from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

const config = defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/**/*.spec.{ts,tsx}'],
    browser: {
      enabled: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/bindings/**', 'src/main.tsx'],
    },
  },
})

export default config
