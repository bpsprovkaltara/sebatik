import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    port: Number(process.env.PORT) || 5173,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
  test: {
    allowOnly: false,
    coverage: {
      provider: "v8", // jalur browser berjalan di Node (TESTING.md §5a)
      include: ["src/**/*.{js,jsx}"],
      exclude: [
        "src/**/*.test.{js,jsx}", // berkas uji itu sendiri, bukan sumber
        "src/test-utils/**", // helper uji, bukan kode aplikasi
      ],
      thresholds: {
        // Lantai = baseline terukur (docs/testing.md); hanya boleh naik, target 80.
        lines: 75,
        functions: 64,
        branches: 65,
        statements: 72,
      },
    },
  },
});
