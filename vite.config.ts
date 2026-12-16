import { belarusian } from './scripts/language.ts'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [belarusian(), react()],
  root: 'src',
  publicDir: '../public',
  base: './',
  build: { outDir: '../dist', emptyOutDir: true, sourcemap: false, minify: 'esbuild' },
  esbuild: { legalComments: 'eof' },
})
