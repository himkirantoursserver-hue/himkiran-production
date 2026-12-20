// Build application code only. No production database content in the JS bundle.
import "../backend/loadEnv.js";
import { build } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { oldManifest } from "../backend/services/siteSnapshot.js";
const outDir = path.resolve(process.env.BUILD_OUT_DIR || "dist");
const previous = await oldManifest();
await build({ build: { outDir, emptyOutDir: true } });
await build({
  build: {
    ssr: "src/render.jsx",
    copyPublicDir: false,
    outDir: path.join(outDir, "_server"),
    emptyOutDir: true,
    rollupOptions: { output: { entryFileNames: "render.js" } },
  },
});
await mkdir(path.join(outDir, "_server"), { recursive: true });
await writeFile(
  path.join(outDir, "_server", "mode.json"),
  JSON.stringify({
    production: process.env.SITE_MODE === "production",
  }),
);
await writeFile(
  path.join(outDir, "site-manifest.json"),
  JSON.stringify(previous),
);
