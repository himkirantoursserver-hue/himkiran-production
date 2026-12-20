import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRepositories } from "../backend/db/drivers/file/index.js";
import { createRuntimeContent } from "../backend/services/runtimeContent.js";
import { findTrip } from "../backend/enquiry.js";
import { serializeSnapshot } from "../backend/staticSite.js";

test("runtime cache refreshes from DB, preserves redirects across restart and excludes private data", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "himkiran-runtime-"));
  try {
    const repos = await createRepositories({
      DB_FILE: path.join(dir, "db.json"),
    });
    await repos.content.saveDocument("settings", {
      siteUrl: "https://example.test",
      phone: "1111111111",
      secret: "PRIVATE",
    });
    await repos.content.saveDocument("homepage", {});
    await repos.content.saveDocument("destinationsPage", {});
    const packageData = {
      id: "trip-1",
      slug: "old",
      status: "published",
      name: "Example",
    };
    await repos.packages.create(packageData);
    await repos.content.saveCollection("itineraries", [
      { id: "private", packageId: "trip-1", note: "PRIVATE" },
    ]);
    await repos.blogs.create({ id: "draft", slug: "draft", status: "draft" });
    let now = 1000;
    const options = {
      repositories: async () => repos,
      now: () => now,
      initialManifest: async () => ({ records: [], redirects: {} }),
    };
    const cache = createRuntimeContent(options);
    const first = await cache.get();
    assert.equal(first.snapshot.settings.phone, "1111111111");
    assert.equal(first.snapshot.settings.secret, undefined);
    assert.equal(first.snapshot.itineraries, undefined);
    assert.deepEqual(first.snapshot.blogs, []);
    await repos.content.saveDocument(
      "settings",
      { siteUrl: "https://example.test", phone: "2222222222" },
      { overwrite: true },
    );
    assert.equal((await cache.get()).snapshot.settings.phone, "1111111111");
    await repos.packages.update("trip-1", { slug: "new" });
    await cache.invalidate(repos);
    assert.equal((await cache.get()).snapshot.settings.phone, "2222222222");
    assert.equal(
      (await cache.get()).manifest.redirects["/tour-packages/old/"],
      "/tour-packages/new/",
    );
    const restarted = createRuntimeContent(options);
    assert.equal(
      (await restarted.get()).manifest.redirects["/tour-packages/old/"],
      "/tour-packages/new/",
    );
    assert.equal((await findTrip("trip-1", repos)).slug, "new");
    await repos.packages.update("trip-1", { status: "draft" });
    assert.equal(await findTrip("trip-1", repos), null);
    now += 31000;
    assert.deepEqual((await cache.get()).snapshot.packages, []);
    assert.deepEqual((await cache.get()).manifest.redirects, {});
    await repos.content.deleteDocument("settings");
    await assert.rejects(cache.invalidate(repos));
    assert.equal((await cache.get()).snapshot.settings.phone, "2222222222");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("hydration JSON cannot break out of its script element", () => {
  const value = { text: "</script><script>alert(1)</script>&" };
  const encoded = serializeSnapshot(value);
  assert.doesNotMatch(encoded, /<|>/);
  assert.deepEqual(JSON.parse(encoded), value);
});
