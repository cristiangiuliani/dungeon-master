import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import pkg from './package.json' with { type: 'json' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: {
    // Expose the dev server on the local network so it can be opened from a tablet.
    host: true,
    fs: {
      // Vite's defaults, plus the private material the dev server must never serve on the network:
      // the local rulebook copy, the user's photos, Claude Code's own files and the AI proxy's local keys.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/rules/**', '**/temp/**', '**/.claude/**', '**/.dev.vars'],
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'worker/src/**/*.test.ts'],
  },
})
