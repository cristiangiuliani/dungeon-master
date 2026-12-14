import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Expose the dev server on the local network so it can be opened from a tablet.
    host: true,
    fs: {
      // Vite's defaults, plus the private material the dev server must never serve on the network:
      // the local rulebook copy, the user's photos and Claude Code's own files.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/rules/**', '**/temp/**', '**/.claude/**'],
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
