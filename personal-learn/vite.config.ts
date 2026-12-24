import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// 個人學習用：只在本機 5190 埠，不對外
export default defineConfig({ plugins: [react()], server: { port: 5190, strictPort: true, host: '127.0.0.1' } })
