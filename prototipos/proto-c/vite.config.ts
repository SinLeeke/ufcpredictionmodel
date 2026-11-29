import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  build: {
    // three va aparte y se carga perezoso: la portada pinta texto antes de que llegue el WebGL
    rollupOptions: { output: { manualChunks: { three: ['three', '@react-three/fiber'] } } },
  },
})
