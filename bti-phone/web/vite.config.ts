import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { resolve } from "path";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [svelte({ inspector: true })],
  base: './', // fivem nui needs to have local dir reference
  resolve: {
    alias: {
      '@assets': resolve("./src/assets"),
      '@components': resolve("./src/components"),
      '@providers': resolve("./src/providers"),
      '@utils': resolve("./src/utils"),
      '@typings': resolve("./src/typings"),
      '@hints': resolve('../../bti-lib/web-shared/hints'),
      '@enums': resolve('./src/enums'),
      '@lib': resolve('./src/lib'),
      '@store': resolve("./src/store"),
    },
  },
  server: {
    port: 5173,
    // ヒントの本文（docs/player/*.md）と共有コード（bti-lib/web-shared）は web の外にある（docs/standards/hints_docs.md）
    fs: { allow: ['.', '../../bti-lib/web-shared', '../../docs/player'] },
  },
  build: {
    emptyOutDir: true,
    outDir: 'build',
    assetsDir: './',
    rollupOptions: {
      output: {
        // fxmanifest.lua が参照するのは index.html のみ（css/js は html 内から相対参照）なので、
        // ハッシュを付けても manifest 側の変更は不要。CEF のディスクキャッシュが古いファイルを
        // 使い続けないよう、ビルドごとにファイル名を変えてキャッシュを無効化する。
        entryFileNames: `[name]-[hash].js`,
        chunkFileNames: `[name]-[hash].js`,
        assetFileNames: `[name]-[hash].[ext]`
      }
    }
  }

})
