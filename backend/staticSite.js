// backend/staticSite.js
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("dist");

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".ttf": "font/ttf",
  ".json": "application/json",
  ".xml": "application/xml",
  ".txt": "text/plain",
};

// 404.html and redirects.json are cached, and re-read automatically
// whenever the dist folder is replaced (for example after "Publish site" in the admin).
let cache = { key: "", missing: "", redirects: {} };

async function siteMeta() {
  const info = await stat(root);
  const key = `${info.ino}:${info.mtimeMs}`;
  if (cache.key !== key) {
    cache = {
      key,
      missing: await readFile(path.join(root, "404.html")),
      redirects: JSON.parse(
        await readFile(path.join(root, "redirects.json"), "utf8"),
      ),
    };
  }
  return cache;
}

export async function serveStaticSite(req, res) {
  let meta;
  try {
    meta = await siteMeta();
  } catch {
    res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end(
      "The website has not been built yet. Run: npm run build:production",
    );
  }

  try {
    const url = new URL(req.url, "http://localhost");
    const name = decodeURIComponent(url.pathname);

    const redirect =
      meta.redirects[name] || meta.redirects[name.replace(/\/+$/, "") + "/"];
    if (
      typeof redirect === "string" &&
      redirect.startsWith("/") &&
      !redirect.startsWith("//")
    ) {
      res.writeHead(301, { Location: redirect });
      return res.end();
    }

    let file = path.resolve(root, "." + name);
    if (file !== root && !file.startsWith(root + path.sep)) {
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(meta.missing);
    }
    if ((await stat(file)).isDirectory()) {
      if (!name.endsWith("/")) {
        res.writeHead(301, { Location: url.pathname + "/" + url.search });
        return res.end();
      }
      file = path.join(file, "index.html");
    }

    const bytes = await readFile(file);
    res.writeHead(name === "/404.html" ? 404 : 200, {
      "Content-Type": types[path.extname(file)] || "application/octet-stream",
    });
    res.end(bytes);
  } catch (error) {
    if (["ENOENT", "ENOTDIR"].includes(error.code)) {
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(meta.missing);
    }
    const status = error instanceof URIError ? 400 : 500;
    res.writeHead(status, { "Content-Type": "text/html; charset=utf-8" });
    res.end(status === 400 ? "Bad request" : "Temporary server error");
  }
}
