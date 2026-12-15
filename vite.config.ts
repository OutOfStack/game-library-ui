/// <reference types="vitest" />

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [
    react()
  ],
  server: {
    port: 3000,
  },
  build: {
    outDir: 'build',
  },
  test: {
    globals: true, // Use globals like `describe` and `test` without importing
    environment: 'jsdom',
    deps: { interopDefault: false }, // import CommonJS packages the way the production build does
    setupFiles: './src/setupTests.ts',
    testTimeout: 15_000, // room for several of the async waits configured in setupTests
  }
})
