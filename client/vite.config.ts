import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the React app proxies API calls, uploads and the WebSocket to the Node server.
const target = "http://localhost:4000";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": target,
      "/uploads": target,
      "/socket.io": { target, ws: true },
    },
  },
});
