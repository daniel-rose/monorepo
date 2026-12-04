import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    // mod/ tests run under `claude plugin test mod` (the engine's kit).
    exclude: ['node_modules/**', 'mod/**'],
    coverage: {
      include: ['mod/hooks/**/*.ts'],
    },
  },
})
