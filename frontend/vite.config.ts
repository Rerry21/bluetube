import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // Any request starting with /api is forwarded to the Go backend.
    // The browser only ever talks to :5173, so we never need CORS.
    // 127.0.0.1 (not "localhost") avoids Node resolving to IPv6 ::1 on Windows.

    proxy: {
      "/api": {
        target: 'http://127.0.0.1:8080',
      },
    },
  },
});