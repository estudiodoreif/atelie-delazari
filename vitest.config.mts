import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests for the pure modules (the money engine and its helpers). Nothing here touches the database.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["src/**/*.test.ts"] },
});
