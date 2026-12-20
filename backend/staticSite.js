// Serve precompiled client assets and request-time React HTML from Atlas.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { runtimeContent } from "./services/runtimeContent.js";
import { pageMetadata, sitemap, robots } from "./services/seo.js";

const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
};
export const serializeSnapshot = (snapshot) =>
  JSON.stringify(snapshot)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
export function createSiteHandler({
  directory = "dist",
  content = runtimeContent,
} = {}) {
  const root = path.resolve(directory);
  let release;
  let version, site;
  let cachedBytes = 0;
  let rendered = new Map();
  const maximumCacheBytes = 8 * 1024 * 1024;
  async function getRelease() {
    if (!release) {
      release = Promise.all([
        readFile(path.join(root, "index.html"), "utf8"),
        readFile(path.join(root, "_server/mode.json"), "utf8"),
        import(pathToFileURL(path.join(root, "_server/render.js")).href),
      ]).then(([template, mode, renderer]) => ({
        template,
        production: JSON.parse(mode).production,
        renderer,
      }));
      release.catch(() => {
        release = undefined;
      });
    }
    return release;
  }
  function send(req, res, status, body, type, cache = "no-store") {
    res.writeHead(status, {
      "Content-Type": type,
      "Cache-Control": cache,
      "X-Content-Type-Options": "nosniff",
    });
    return res.end(req.method === "HEAD" ? undefined : body);
  }
  return async function serve(req, res) {
    if (!["GET", "HEAD"].includes(req.method)) {
      res.setHeader("Allow", "GET, HEAD");
      return send(req, res, 405, "Method not allowed", "text/plain");
    }
    const url = new URL(req.url, "http://localhost");
    const name = decodeURIComponent(url.pathname);
    if (
      name.includes("\\") ||
      name.split("/").some((p) => p === ".." || p.startsWith(".")) ||
      name.startsWith("/_server")
    )
      return send(req, res, 404, "Not found", "text/plain");
    const ext = path.extname(name).toLowerCase();
    // Serve only public file types; never expose server bundle, manifest or arbitrary JSON.
    if (
      types[ext] &&
      (/^\/(assets|images|fonts)\//.test(name) || /^\/favicon\./.test(name))
    ) {
      const file = path.resolve(root, "." + name);
      if (!file.startsWith(root + path.sep))
        return send(req, res, 404, "Not found", "text/plain");
      try {
        return send(
          req,
          res,
          200,
          await readFile(file),
          types[ext],
          name.startsWith("/assets/")
            ? "public, max-age=31536000, immutable"
            : "public, max-age=3600",
        );
      } catch (error) {
        if (!["ENOENT", "ENOTDIR", "EISDIR"].includes(error.code)) throw error;
        return send(req, res, 404, "Not found", "text/plain");
      }
    }
    try {
      const { template, production, renderer } = await getRelease();
      const current = await content.get();
      if (current !== version) {
        site = renderer.createSiteContent(current.snapshot);
        version = current;
        rendered = new Map();
        cachedBytes = 0;
      }
      if (name === "/sitemap.xml")
        return send(
          req,
          res,
          200,
          sitemap(site, renderer, production),
          "application/xml; charset=utf-8",
        );
      if (name === "/robots.txt")
        return send(
          req,
          res,
          200,
          robots(site, production),
          "text/plain; charset=utf-8",
        );
      const normalized = name.replace(/\/+$/, "") + "/";
      const redirect = Object.hasOwn(current.manifest.redirects, normalized)
        ? current.manifest.redirects[normalized]
        : undefined;
      if (
        typeof redirect === "string" &&
        redirect.startsWith("/") &&
        !redirect.startsWith("//")
      ) {
        res.writeHead(301, {
          Location: redirect + url.search,
          "Cache-Control": "no-store",
        });
        return res.end();
      }
      const page = site.route(name);
      if (page.type !== "missing" && name !== page.path) {
        res.writeHead(301, {
          Location: page.path + url.search,
          "Cache-Control": "no-store",
        });
        return res.end();
      }
      const status = page.type === "missing" ? 404 : 200;
      const key = page.path;
      let html = rendered.get(key);
      if (!html) {
        const metadata = pageMetadata(site, key, production);
        html = template
          .replace("<!--head-->", () => metadata.head)
          .replace("<!--tagbody-->", () => metadata.tagbody)
          .replace("<!--app-->", () => renderer.render(key, site))
          .replace(
            "</body>",
            () =>
              '<script type="application/json" id="site-content">' +
              serializeSnapshot(current.snapshot) +
              "</script></body>",
          );
        const bytes = Buffer.byteLength(html);
        if (bytes <= maximumCacheBytes) {
          while (
            rendered.size &&
            (rendered.size >= 100 || cachedBytes + bytes > maximumCacheBytes)
          ) {
            const oldest = rendered.keys().next().value;
            cachedBytes -= Buffer.byteLength(rendered.get(oldest));
            rendered.delete(oldest);
          }
          rendered.set(key, html);
          cachedBytes += bytes;
        }
      }
      return send(req, res, status, html, "text/html; charset=utf-8");
    } catch (error) {
      console.error("Website rendering failed:", error.name, error.code || "");
      res.setHeader("Retry-After", "30");
      return send(
        req,
        res,
        503,
        "Website temporarily unavailable. Please try again.",
        "text/plain; charset=utf-8",
      );
    }
  };
}
export const serveStaticSite = createSiteHandler();
