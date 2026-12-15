import { resolve } from "node:path";
import { defineConfig } from "electron-vite";
import { prunePuppets } from "./tools/build/prunePuppets.ts";

// main·preload는 electron/, 렌더러는 저장소 루트의 index.html + src/ 를 그대로 써요.
// 브라우저만으로 돌릴 때는 vite.config.ts(`npm run dev:web`)를 써요.
export default defineConfig({
  main: {
    build: {
      lib: { entry: resolve("electron/main/index.ts") },
    },
  },
  preload: {
    build: {
      // 샌드박스 preload는 CommonJS여야 해요.
      lib: { entry: resolve("electron/preload/index.ts"), formats: ["cjs"] },
      rolldownOptions: { output: { entryFileNames: "[name].cjs" } },
    },
  },
  renderer: {
    root: ".",
    plugins: [prunePuppets()],
    build: {
      chunkSizeWarningLimit: 4000,
      // electron-vite는 렌더러를 기본으로 압축하지 않아요. 압축하면 8.1MB → 2.0MB, 첫 화면이 약 13% 빨라요 (2026-12-15 e2e perf, 소프트웨어 GL)
      minify: true,
      rolldownOptions: { input: resolve("index.html") },
    },
  },
});
