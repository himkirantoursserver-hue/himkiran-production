// scripts/build.mjs
import { build, createServer } from "vite";
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import "../backend/loadEnv.js";
import { getRepositories, closeRepositories } from "../backend/db/index.js";
import {
  loadSiteSnapshot,
  writeSnapshot,
  oldManifest,
  buildManifest,
} from "../backend/services/siteSnapshot.js";
const production = process.env.SITE_MODE === "production";
const useDb = production || process.env.SITE_DATA_SOURCE === "database";
let snapshotDir;
let snapshot;
if (useDb) {
  try {
    snapshot = await loadSiteSnapshot(await getRepositories());
  } finally {
    await closeRepositories();
  }
  snapshotDir = await mkdtemp(path.resolve(".site-data-"));
  await writeSnapshot(snapshot, snapshotDir);
  process.env.SITE_DATA_DIR = snapshotDir;
}
const source = process.env.SITE_DATA_DIR || "data";

// Check independent admin records without importing private plans into the frontend.
const packages = JSON.parse(
  await readFile(path.join(source, "packages.json"), "utf8"),
);
const itineraries = JSON.parse(
  await readFile(path.join(source, "itineraries.json"), "utf8"),
);
const packageIds = new Set(packages.map((item) => item.id));
const planIds = new Set();
for (const plan of itineraries) {
  if (!plan.id || planIds.has(plan.id) || !packageIds.has(plan.packageId)) {
    throw new Error("Invalid itinerary ID or package reference: " + plan.id);
  }
  planIds.add(plan.id);
}
// The admin "Publish" button builds into BUILD_OUT_DIR (dist-next) and swaps it in
// only when the build succeeds, so the live site is never left half-built.
const outDir = process.env.BUILD_OUT_DIR || "dist";
const previousManifest = await oldManifest();
await build({ build: { outDir } });
const template = await readFile(path.join(outDir, "index.html"), "utf8");
const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
});
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
try {
  const {
    render,
    settings,
    trips,
    blogs,
    pages,
    pageUrl,
    staticRoutes,
    route,
    tripUrl,
    blogUrl,
  } = await server.ssrLoadModule("/src/render.jsx");
  const base = new URL(settings.siteUrl).origin;
  const paths = [
    ...staticRoutes,
    ...trips.map(tripUrl),
    ...blogs.map(blogUrl),
    ...pages.map(pageUrl),
  ];
  for (const url of [...paths, "/404.html"]) {
    const page = route(url),
      canonical = base + url,
      title = page.title + " | " + settings.brand;
    const image = new URL(page.image || settings.defaultShareImage, base).href;
    const meta = (k, v, og = false) =>
      "<meta " +
      (og ? "property" : "name") +
      '="' +
      esc(k) +
      '" content="' +
      esc(v) +
      '">';
    const org = {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: settings.brand,
      url: base,
      logo: new URL(settings.logo, base).href,
    };
    const ld =
      page.type === "home"
        ? [org]
        : page.type === "missing"
          ? []
          : [
              {
                "@context": "https://schema.org",
                "@type": "BreadcrumbList",
                itemListElement: [
                  {
                    "@type": "ListItem",
                    position: 1,
                    name: "Home",
                    item: base + "/",
                  },
                  {
                    "@type": "ListItem",
                    position: 2,
                    name: page.title,
                    item: canonical,
                  },
                ],
              },
            ];
    if (page.type === "blog")
      ld.push({
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: page.title,
        description: page.description,
        image,
        url: canonical,
        author: { "@type": "Organization", name: settings.brand },
        ...(page.item.createdAt ? { datePublished: page.item.createdAt } : {}),
        ...(page.item.updatedAt ? { dateModified: page.item.updatedAt } : {}),
      });
    const head = [
      "<title>" + esc(title) + "</title>",
      meta("description", page.description),
      meta(
        "robots",
        production && page.type !== "missing" && !page.item?.noindex
          ? "index,follow"
          : "noindex,follow",
      ),
      page.type === "missing"
        ? ""
        : '<link rel="canonical" href="' + esc(canonical) + '">',
      ...Object.entries({
        title,
        description: page.description,
        url: canonical,
        type: page.type === "blog" ? "article" : "website",
        site_name: settings.brand,
        image,
        "image:alt": page.item?.imageAlt || page.title,
      }).map(([k, v]) => meta("og:" + k, v, true)),
      ...Object.entries({
        card: "summary_large_image",
        title,
        description: page.description,
        image,
      }).map(([k, v]) => meta("twitter:" + k, v)),
      ...ld.map(
        (o) =>
          '<script type="application/ld+json">' +
          JSON.stringify(o).replace(/</g, "\\u003c") +
          "</script>",
      ),
    ].join("\n");
    const id = settings.gtm;
    const tag =
      production && id
        ? '<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({"gtm.start":new Date().getTime(),event:"gtm.js"});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!="dataLayer"?"&l="+l:"";j.async=true;j.src="https://www.googletagmanager.com/gtm.js?id="+i+dl;f.parentNode.insertBefore(j,f);})(window,document,"script","dataLayer",' +
          JSON.stringify(id) +
          ");</script>"
        : "";
    const ns = tag
      ? '<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=' +
        esc(id) +
        '" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>'
      : "";
    const file =
      url === "/404.html"
        ? path.join(outDir, "404.html")
        : path.join(outDir, url, "index.html");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(
      file,
      template
        .replace("<!--head-->", () => head + tag)
        .replace("<!--tagbody-->", () => ns)
        .replace("<!--app-->", () => render(url)),
    );
  }
  await writeFile(
    path.join(outDir, "sitemap.xml"),
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      (production ? paths.filter((u) => !route(u).item?.noindex) : [])
        .map((u) => {
          const date = route(u).item?.updatedAt;
          const lastmod =
            date && !Number.isNaN(Date.parse(date))
              ? "<lastmod>" + esc(new Date(date).toISOString()) + "</lastmod>"
              : "";
          return "<url><loc>" + esc(base + u) + "</loc>" + lastmod + "</url>";
        })
        .join("") +
      "</urlset>",
  );
  await writeFile(
    path.join(outDir, "robots.txt"),
    "User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n" +
      (production ? "Sitemap: " + base + "/sitemap.xml\n" : ""),
  );
  const manifest = buildManifest(
    snapshot || { packages: trips, blogs, pages, settings },
    previousManifest,
  );
  await writeFile(
    path.join(outDir, "redirects.json"),
    JSON.stringify(manifest.redirects),
  );
  await writeFile(
    path.join(outDir, "site-manifest.json"),
    JSON.stringify(manifest),
  );
} finally {
  await server.close();
  if (snapshotDir) await rm(snapshotDir, { recursive: true, force: true });
}
