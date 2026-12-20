// vite.config.js
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Where `npm run dev:server` is listening. Change it with BACKEND_URL in .env.
  const backend = env.BACKEND_URL || "http://localhost:4000";

  return {
    // Expose ONLY the public ImageKit endpoint to the website code.
    // Never add a broad "IMAGEKIT_" prefix: that would leak the private key.
    envPrefix: ["VITE_", "IMAGEKIT_URL_ENDPOINT"],
    server: {
      // During `npm run dev`, requests for the backend are forwarded to `npm run dev:server`.
      proxy: {
        "/api": { target: backend, xfwd: true },
        "/admin": { target: backend, xfwd: true },
      },
    },
  };
});
