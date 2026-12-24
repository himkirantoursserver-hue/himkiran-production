// Keep HTML and its assets on the same release for the lifetime of the admin module.
// Reading files on each request can mix old in-memory templates with new CSS
// immediately after a git pull, before the Node process has restarted.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const files = [
  "admin.css",
  "admin.js",
  "blog-form.js",
  "package-form.js",
  "editor-common.js",
  "content-form.js",
  "gallery-bulk.js",
  "ckeditor.js",
];

const assets = new Map(
  files.map((name) => {
    const file =
      name === "ckeditor.js"
        ? require.resolve("@ckeditor/ckeditor5-build-classic/build/ckeditor.js")
        : new URL(`./assets/${name}`, import.meta.url);
    const body = readFileSync(file);
    const version = createHash("sha256")
      .update(body)
      .digest("hex")
      .slice(0, 16);
    const type = name.endsWith(".css")
      ? "text/css; charset=utf-8"
      : "text/javascript; charset=utf-8";
    return [name, { body, version, type }];
  }),
);

export function getAdminAsset(name) {
  return assets.get(name);
}

export function adminAssetUrl(name) {
  const asset = getAdminAsset(name);
  if (!asset) throw new Error(`Unknown admin asset: ${name}`);
  return `/admin/assets/${name}?v=${asset.version}`;
}

export function adminScripts(...names) {
  return names
    .map((name) => `<script src="${adminAssetUrl(name)}"></script>`)
    .join("");
}
