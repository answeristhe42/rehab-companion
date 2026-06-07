import { defineConfig } from "vitest/config";
import { fileURLToPath, URL } from "node:url";

// 测试配置独立于 vite.config，避免 vitest 内置的 vite 类型与项目 vite 版本冲突。
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
