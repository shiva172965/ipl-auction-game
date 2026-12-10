import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createRoomApiMiddleware } from "./roomApi.js";

function localRoomsPlugin() {
  return {
    name: "local-auction-rooms",
    configureServer(server) {
      const port = server.config.server.port || 5173;
      server.middlewares.use(createRoomApiMiddleware({ port }));
    }
  };
}

export default defineConfig({
  plugins: [react(), localRoomsPlugin()],
  server: {
    host: true,
    port: 5173
  }
});
