// The database is authoritative. Seed input is never used as a runtime fallback.
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { destinationPagePaths } from "../../shared/packagePagination.js";
export const documents = ["settings", "homepage", "destinationsPage"];
export const collections = ["gallery", "faqs", "itineraries", "pages"];
export async function loadSiteSnapshot(
  repos,
  { includeItineraries = true } = {},
) {
  const result = {};
  for (const name of documents) {
    const value = await repos.content.getDocument(name);
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new Error(
        "Missing website document: " + name + ". Run initial seed:data.",
      );
    result[name] = value;
  }
  for (const name of collections)
    result[name] =
      name === "itineraries" && !includeItineraries
        ? []
        : await repos.content.listCollection(name);
  result.packages = (await repos.packages.findAll()).filter(
    (p) => p.status === "published",
  );
  result.blogs = (await repos.blogs.findAll()).filter(
    (b) => b.status === "published",
  );
  result.pages = result.pages.filter((p) => p.status === "published");
  const ids = new Set(result.packages.map((p) => p.id));
  result.gallery = result.gallery.filter(
    (g) =>
      typeof g.image === "string" &&
      /^(https:\/\/[^\s]+|\/images\/[\w./-]+)$/.test(g.image) &&
      (!g.packageId || ids.has(g.packageId)),
  );
  result.itineraries = result.itineraries.filter((i) => ids.has(i.packageId));
  return result;
}
export async function writeSnapshot(snapshot, directory) {
  await mkdir(directory, { recursive: true });
  await Promise.all(
    Object.entries(snapshot)
      .filter(([name]) => name !== "itineraries")
      .map(([name, data]) =>
        writeFile(
          path.join(directory, name + ".json"),
          JSON.stringify(data, null, 2) + "\n",
        ),
      ),
  );
}
export async function oldManifest(directory = "dist") {
  try {
    return JSON.parse(
      await readFile(path.join(directory, "site-manifest.json"), "utf8"),
    );
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return { records: [], redirects: {} };
  }
}
// Retain redirects across releases; resolve chains to the current published URL.
// Deleted/unpublished pages are not redirected to unrelated content.
export function buildManifest(
  snapshot,
  previous = { records: [], redirects: {} },
) {
  const records = [
    ...snapshot.packages.map((p) => ({
      key: "package:" + p.id,
      url: "/tour-packages/" + p.slug + "/",
      name: p.name,
      id: p.id,
    })),
    ...(snapshot.pages || []).map((p) => ({
      key: "page:" + p.id,
      url: "/pages/" + p.slug + "/",
    })),
    ...snapshot.blogs.map((b) => ({
      key: "blog:" + (b.id || b.slug),
      url: "/travel-guides/" + b.slug + "/",
    })),
  ];
  const current = new Map(records.map((r) => [r.key, r.url]));
  const live = new Set([
    "/",
    ...destinationPagePaths(snapshot.packages.length),
    "/gallery/",
    "/contact/",
    "/blogs/",
    ...records.map((r) => r.url),
  ]);
  const candidates = { ...previous.redirects, ...snapshot.settings.redirects };
  for (const old of previous.records || []) {
    const next = current.get(old.key);
    if (next && next !== old.url) candidates[old.url] = next;
  }
  const redirects = {};
  for (const [from, to] of Object.entries(candidates)) {
    if (
      !from.startsWith("/") ||
      from.startsWith("//") ||
      live.has(from) ||
      typeof to !== "string"
    )
      continue;
    let target = to;
    const seen = new Set([from]);
    while (
      !live.has(target) &&
      typeof candidates[target] === "string" &&
      !seen.has(target)
    ) {
      seen.add(target);
      target = candidates[target];
    }
    if (live.has(target) && from !== target) redirects[from] = target;
  }
  return { records, redirects };
}
