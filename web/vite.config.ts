import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), vanillaExtractPlugin()],
  build: {
    chunkSizeWarningLimit: 800, // MSAL is most of the bundle
    rolldownOptions: {
      // redirect.html is the MSAL v5 redirect bridge page and must be its own entry.
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        redirect: resolve(import.meta.dirname, 'redirect.html'),
      },
    },
  },
  server: {
    // `cargo run` in ../api listens on 3000.
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
})
