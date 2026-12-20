// Database-backed Vite editing preview. Refresh the snapshot when content changes.
import "../backend/loadEnv.js";
import { createServer } from "vite";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { getRepositories, closeRepositories } from "../backend/db/index.js";
import {
  loadSiteSnapshot,
  writeSnapshot,
} from "../backend/services/siteSnapshot.js";

const snapshotDir = await mkdtemp(path.resolve(".site-data-"));
let server;
let interval;
let pending;
let stopping = false;
let signature;
let lastError = "";

async function refresh() {
  const snapshot = await loadSiteSnapshot(await getRepositories());
  const next = JSON.stringify(snapshot);
  if (signature === next) return;
  await writeSnapshot(snapshot, snapshotDir);
  signature = next;
  if (server) {
    server.moduleGraph.invalidateAll();
    server.ws.send({ type: "full-reload", path: "*" });
  }
}

async function shutdown() {
  if (stopping) return;
  stopping = true;
  clearInterval(interval);
  await pending?.catch(() => {});
  try {
    await server?.close();
    await closeRepositories();
  } finally {
    await rm(snapshotDir, { recursive: true, force: true });
  }
}

try {
  // A missing database fails startup; never load seed files as a fallback.
  await refresh();
  process.env.SITE_DATA_DIR = snapshotDir;
  server = await createServer({ server: { port: 5173 } });
  await server.listen();
  server.printUrls();
  console.log(
    "Website preview uses the configured database, not seed content.",
  );
  interval = setInterval(() => {
    if (stopping || pending) return;
    pending = refresh()
      .then(() => {
        lastError = "";
      })
      .catch((error) => {
        // Keep the last database snapshot while a transient connection fails.
        if (error.message !== lastError) {
          console.error("Database preview refresh failed:", error.message);
          lastError = error.message;
        }
      })
      .finally(() => {
        pending = undefined;
      });
  }, 5000);
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      void shutdown().catch(console.error);
    });
  }
} catch (error) {
  await shutdown();
  throw error;
}
