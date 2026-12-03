import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// In dev, every /api call is forwarded to the FastAPI server on port 8000,
// so the frontend never needs to know the backend address.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8000' },
  },
})
