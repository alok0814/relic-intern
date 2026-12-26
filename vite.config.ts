import { fileURLToPath, URL } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

export default defineConfig({
  // GitHub Pages では /relic-intern/ の下で公開するため、ビルド時に渡す
  base: process.env.BASE_PATH ?? "/",
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // 3D表示（Three.js）は遅延読み込みの別チャンクなので、警告の基準だけ引き上げる
  build: { chunkSizeWarningLimit: 1100 },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
})
