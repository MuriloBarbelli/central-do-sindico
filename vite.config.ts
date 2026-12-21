import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// "base" é o caminho do site no GitHub Pages: murilobarbelli.github.io/central-do-sindico/
// Em desenvolvimento (npm run dev) continua sendo a raiz.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/central-do-sindico/' : '/',
  plugins: [react(), tailwindcss()],
}))
