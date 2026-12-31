import { defineConfig } from 'vite'
import { bayOnly } from './src/city/edition.ts'
import { shorePacks } from './tools/shorePacks.ts'

// Let the game, Three's core and WebGL renderer load in parallel.
export default defineConfig({
  plugins: [shorePacks(bayOnly)],
  worker: { format: 'es' },
  build: {
    copyPublicDir:!bayOnly,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /[\\/]three[\\/]build[\\/]three\.core\.js/, priority: 20 },
            { name: 'three-webgl', test: /[\\/]three[\\/]build[\\/]three\.module\.js/, priority: 10 },
          ],
        },
      },
    },
  },
})
