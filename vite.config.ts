import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative URLs, so the export works at a gateway subpath or an ENS name.
  base: "./",
  plugins: [react()],
  build: { target: "es2022" },
  test: { include: ["src/**/*.test.ts"] },
});
