import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  // `config/webVersion.ts` in the tests: a version that is plainly not a release.
  define: { __WEB_VERSION__: JSON.stringify('0.0.0-test') },
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    // Above the 5 s of the waits in src/test/setup.ts, so a slow wait reports itself
    // ("Unable to find ...") instead of being cut off by the test's own timeout.
    testTimeout: 15000,
    css: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'src/test/',
        '**/*.d.ts',
        '**/*.config.*',
        '**/mockData',
        '**/__tests__/**'
      ]
    }
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  }
})
