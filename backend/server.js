// backend/server.js - starts the backend.
//
//   npm start             production: API + admin + built website, on PORT (default 4173)
//   npm run dev:server    development: API + admin only, on PORT (default 4000);
//                         run `npm run dev` next to it for the website (Vite proxies /api and /admin here)
import "./loadEnv.js";
import http from "node:http";
import { createApp, routeNames } from "./app.js";
import { closeRepositories } from "./db/index.js";

const apiOnly = process.argv.includes("--api-only");
const port = Number(process.env.PORT) || (apiOnly ? 4000 : 4173);

const server = http.createServer(createApp({ serveSite: !apiOnly }));

server.listen(port, () => {
  console.log(
    apiOnly
      ? `Backend (API only) running at http://localhost:${port}`
      : `Server running at http://localhost:${port}`,
  );
  console.log(
    "Routes: " + routeNames().join(", ") + (apiOnly ? "" : ", website (dist)"),
  );
});

server.on("error", (error) => {
  console.error(
    error.code === "EADDRINUSE"
      ? `Port ${port} is already in use. Stop the other process or set PORT in .env.`
      : error,
  );
  process.exit(1);
});

// Close cleanly on Ctrl+C, hosting restarts and `node --watch` reloads.
let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  server.close();
  await closeRepositories().catch(() => {});
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
