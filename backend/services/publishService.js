import { spawn } from "node:child_process";
import { rename, rm } from "node:fs/promises";
import path from "node:path";
const state = { running: false, last: null };
export const getPublishState = () => state;
function runBuild() {
  return new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      [path.resolve("scripts/production.mjs")],
      {
        env: {
          ...process.env,
          SITE_MODE:
            (process.env.PUBLISH_MODE ||
              (process.argv.includes("--api-only")
                ? "preview"
                : "production")) === "preview"
              ? "preview"
              : "production",
          SITE_DATA_SOURCE: "database",
          BUILD_OUT_DIR: "dist-next",
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    let output = "";
    const collect = (chunk) => {
      output = (output + chunk).slice(-6000);
    };
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);
    const timer = setTimeout(() => child.kill("SIGKILL"), 300000);
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0, output });
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ ok: false, output: error.message });
    });
  });
}
export async function swapIn() {
  await rm("dist-prev", { recursive: true, force: true });
  let moved = false;
  try {
    await rename("dist", "dist-prev");
    moved = true;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  try {
    await rename("dist-next", "dist");
  } catch (error) {
    if (moved) await rename("dist-prev", "dist");
    throw error;
  }
  await rm("dist-prev", { recursive: true, force: true }).catch(console.error);
}
export async function publishSite() {
  if (state.running)
    return { ok: false, output: "A publish is already running." };
  state.running = true;
  try {
    await rm("dist-next", { recursive: true, force: true });
    const result = await runBuild();
    if (result.ok) await swapIn();
    state.last = { ...result, at: new Date().toISOString() };
  } catch (error) {
    state.last = {
      ok: false,
      output: error.message,
      at: new Date().toISOString(),
    };
  } finally {
    state.running = false;
    await rm("dist-next", { recursive: true, force: true }).catch(
      console.error,
    );
  }
  return state.last;
}
