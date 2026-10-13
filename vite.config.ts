import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { explainPlugin } from './server/explain-plugin.ts'
import { mediapipeAssetsPlugin } from './server/mediapipe-assets.ts'

export default defineConfig({
  plugins: [react(), explainPlugin(), mediapipeAssetsPlugin()],
  server: {
    host: true,
    port: 4317,
    strictPort: true,
  },
  preview: {
    host: true,
    port: 4317,
    strictPort: true,
  },
  optimizeDeps: {
    exclude: ['@mediapipe/tasks-vision'],
  },
})
