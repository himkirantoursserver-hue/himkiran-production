import "../backend/loadEnv.js";
import { createServer } from "vite";
const server = await createServer({ server: { port: 5173 } });
await server.listen();
server.printUrls();
console.log(
  "Start the API separately with npm run dev:server. Reload the browser to fetch updated database content.",
);
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, async () => {
    await server.close();
    process.exit(0);
  });
}
