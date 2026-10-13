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
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@mediapipe/tasks-vision')) return 'mediapipe-tasks'
        },
      },
    },
    modulePreload: {
      resolveDependencies(_filename, deps) {
        return deps.filter((dep) => !dep.includes('mediapipe-tasks'))
      },
    },
  },
})
