import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Left to itself the dev server can listen on IPv6 (::1) only, and then
  // http://127.0.0.1:5173 shows nothing.
  server: { host: '127.0.0.1' },
})
