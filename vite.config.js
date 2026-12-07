import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' => the build works from any static host or sub-folder (same as the Cradle project)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2020', chunkSizeWarningLimit: 3000 },
})
