import test from "node:test";
import assert from "node:assert/strict";
import {
  loadSiteSnapshot,
  buildManifest,
} from "../backend/services/siteSnapshot.js";
import { createRepositories } from "../backend/db/drivers/file/index.js";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
test("database snapshot respects published state, empty collections and URL changes", async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), "himkiran-"));
  try {
    const repos = await createRepositories({
      DB_FILE: path.join(temp, "db.json"),
    });
    for (const name of ["settings", "homepage", "destinationsPage"])
      await repos.content.saveDocument(name, {});
    const blog = {
      id: "stable",
      slug: "old",
      title: "Old",
      status: "published",
      createdAt: "2026-01-01",
    };
    await repos.blogs.create(blog);
    await repos.blogs.create({
      ...blog,
      id: "draft",
      slug: "draft",
      status: "draft",
    });
    let snap = await loadSiteSnapshot(repos);
    assert.deepEqual(
      snap.blogs.map((x) => x.id),
      ["stable"],
    );
    const old = buildManifest(snap);
    await repos.blogs.update("stable", { slug: "new" });
    snap = await loadSiteSnapshot(repos);
    const renamed = buildManifest(snap, old);
    assert.equal(
      renamed.redirects["/travel-guides/old/"],
      "/travel-guides/new/",
    );
    await repos.blogs.delete("stable");
    snap = await loadSiteSnapshot(repos);
    assert.deepEqual(snap.blogs, []);
    assert.deepEqual(buildManifest(snap, renamed).redirects, {});
    await repos.content.saveCollection(
      "faqs",
      [{ question: "Q", answer: "A" }],
      { keyField: "question" },
    );
    await repos.content.deleteItem("faqs", "Q");
    assert.deepEqual((await loadSiteSnapshot(repos)).faqs, []);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
