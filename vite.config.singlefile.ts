import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * 单文件构建配置：产出 dist-single/，再把资源内联成单个 HTML。
 * 目标：U 盘双击 index.html 即可使用(file:// 协议),不需要服务器/端口/网络。
 */
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist-single',
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100000000,   // 尽量把资源内联
    chunkSizeWarningLimit: 20000,
    rollupOptions: {
      output: {
        format: 'iife',             // 不用 ES module(file:// 下 module 会被 CORS 拦截)
        inlineDynamicImports: true, // 合并所有 chunk(禁用代码分割)
        entryFileNames: 'app.js',
        assetFileNames: 'app.[ext]',
      },
    },
  },
})
