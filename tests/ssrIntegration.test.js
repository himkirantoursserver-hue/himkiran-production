import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, stat } from "node:fs/promises";
import path from "node:path";
import { createServer } from "node:http";
import { once } from "node:events";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createRepositories } from "../backend/db/drivers/file/index.js";
import { createRuntimeContent } from "../backend/services/runtimeContent.js";
import { createSiteHandler } from "../backend/staticSite.js";

test("SSR renders latest database pages, SEO, redirects and 404 without rebuilding", async () => {
  const directory = await mkdtemp(path.resolve(".ssr-test-"));
  let server;
  try {
    const output = path.join(directory, "dist");
    await promisify(execFile)(process.execPath, ["scripts/production.mjs"], {
      env: {
        ...process.env,
        BUILD_OUT_DIR: output,
        SITE_MODE: "production",
        DB_DRIVER: "file",
        DB_FILE: path.join(directory, "missing-build-db.json"),
      },
      timeout: 90000,
    });
    const asset = await stat(path.join(output, "_server/render.js"));
    const repos = await createRepositories({
      DB_FILE: path.join(directory, "test-db.json"),
    });
    await repos.content.saveDocument("settings", {
      siteUrl: "https://example.test",
      brand: "Test Tours",
      phone: "1111111111",
      whatsapp: "919876543210",
      email: "before@example.test",
      logo: "/images/logo.webp",
      defaultShareImage: "/images/share.webp",
      gtm: "GTM-TEST",
    });
    await repos.content.saveDocument("homepage", {
      title: "Home",
      description: "Home SEO",
      packagesTitle: "Packages",
      introTitle: "Introduction",
    });
    await repos.content.saveDocument("destinationsPage", {
      title: "Destinations",
      description: "Travel",
      listingTitle: "Find your destination",
      why: { title: "Why us", points: [] },
    });
    const content = createRuntimeContent({
      repositories: async () => repos,
      initialManifest: async () => ({ records: [], redirects: {} }),
    });
    server = createServer(createSiteHandler({ directory: output, content }));
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const origin = "http://127.0.0.1:" + server.address().port;
    const get = (url) => fetch(origin + url, { redirect: "manual" });
    let result = await get("/");
    assert.equal(result.status, 200);
    let html = await result.text();
    assert.match(html, /<h1>Home<\/h1>/);
    assert.match(html, /https:\/\/example.test\//);
    assert.match(html, /1111111111/);
    assert.match(html, /GTM-TEST/);
    assert.match(html, /id="site-content"/);
    assert.equal((await get("/destinations/")).status, 200);
    await repos.content.saveDocument(
      "settings",
      {
        siteUrl: "https://example.test",
        brand: "Test Tours",
        phone: "2222222222",
        whatsapp: "919876543210",
        email: "new@example.test",
        logo: "/images/logo.webp",
      },
      { overwrite: true },
    );
    await repos.packages.create({
      id: "trip-1",
      name: "New Trek",
      title: "New Trek",
      slug: "new-trek",
      status: "published",
      category: "Trekking",
      description: "New trip",
      sortOrder: 1,
      featured: true,
    });
    await repos.content.saveCollection("pages", [
      {
        id: "p1",
        slug: "contact-info",
        title: "Contact info",
        summary: "Custom SEO",
        content: "<p>Custom page</p>",
        status: "published",
        showInFooter: true,
      },
    ]);
    await repos.blogs.create({
      id: "b1",
      slug: "new-blog",
      title: "New blog",
      summary: "Fresh SEO",
      content: "<p>New material</p>",
      status: "published",
      createdAt: "2026-01-01T00:00:00Z",
    });
    await repos.blogs.create({
      id: "b2",
      slug: "hidden",
      title: "Hidden",
      summary: "Hidden SEO",
      status: "published",
      createdAt: "2026-01-01T00:00:00Z",
      noindex: true,
    });
    await content.invalidate(repos);
    html = await (await get("/contact/")).text();
    assert.match(html, /2222222222/);
    assert.match(html, /new@example.test/);
    assert.doesNotMatch(html, /1111111111/);
    html = await (await get("/travel-guides/new-blog/")).text();
    assert.match(html, /<h1>New blog<\/h1>/);
    assert.match(html, /BlogPosting/);
    assert.match(
      await (await get("/tour-packages/new-trek/")).text(),
      /<h1>New Trek<\/h1>/,
    );
    assert.match(
      await (await get("/pages/contact-info/")).text(),
      /<h1>Contact info<\/h1>/,
    );
    for (const route of ["/", "/destinations/", "/gallery/", "/blogs/"])
      assert.equal((await get(route)).status, 200);
    let xml = await (await get("/sitemap.xml")).text();
    assert.match(xml, /travel-guides\/new-blog\//);
    assert.match(xml, /tour-packages\/new-trek\//);
    assert.match(xml, /pages\/contact-info\//);
    assert.match(
      await (await get("/robots.txt")).text(),
      /Sitemap: https:\/\/example.test\/sitemap.xml/,
    );
    assert.doesNotMatch(xml, /travel-guides\/hidden\//);
    assert.match(
      await (await get("/travel-guides/hidden/")).text(),
      /noindex,follow/,
    );
    await repos.blogs.update("b1", { slug: "renamed" });
    await content.invalidate(repos);
    result = await get("/travel-guides/new-blog/");
    assert.equal(result.status, 301);
    assert.equal(result.headers.get("location"), "/travel-guides/renamed/");
    await repos.blogs.update("b1", { status: "draft" });
    await content.invalidate(repos);
    assert.equal((await get("/travel-guides/renamed/")).status, 404);
    assert.equal((await get("/_server/render.js")).status, 404);
    assert.equal((await get("/private.json")).status, 404);
    assert.equal(
      (await stat(path.join(output, "_server/render.js"))).mtimeMs,
      asset.mtimeMs,
    );
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
});
