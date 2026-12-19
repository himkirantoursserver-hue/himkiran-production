// scripts/imagekit-upload.mjs
// Uploads everything in public/images to ImageKit (folder /images),
// keeping the same file names so "/images/x.webp" maps to <endpoint>/images/x.webp.
// Run: npm run images:upload
import "../backend/loadEnv.js";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
const sourceDir = path.resolve("public/images");
const skip = new Set(["favicon.png"]); // the favicon stays on your own domain
const types = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

if (!privateKey) {
  console.error("IMAGEKIT_PRIVATE_KEY is missing. Add it to your .env file.");
  process.exit(1);
}

const auth = "Basic " + Buffer.from(privateKey + ":").toString("base64");
const files = (await readdir(sourceDir)).filter(
  (name) => types[path.extname(name).toLowerCase()] && !skip.has(name),
);

let failed = 0;
for (const name of files) {
  const bytes = await readFile(path.join(sourceDir, name));
  const form = new FormData();
  form.append(
    "file",
    new Blob([bytes], { type: types[path.extname(name).toLowerCase()] }),
    name,
  );
  form.append("fileName", name);
  form.append("folder", "/images");
  form.append("useUniqueFileName", "false");
  form.append("overwriteFile", "true");

  try {
    const response = await fetch(
      "https://upload.imagekit.io/api/v1/files/upload",
      {
        method: "POST",
        headers: { Authorization: auth },
        body: form,
      },
    );
    const body = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(body.message || "HTTP " + response.status);
    console.log("uploaded  " + name + "  ->  " + body.url);
  } catch (error) {
    failed++;
    console.error("FAILED    " + name + "  (" + error.message + ")");
  }
}

console.log(`\nDone: ${files.length - failed} uploaded, ${failed} failed.`);
if (failed) process.exit(1);
