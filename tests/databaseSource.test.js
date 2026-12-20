import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRepositories } from "../backend/db/drivers/file/index.js";
import {
  loadSiteSnapshot,
  writeSnapshot,
} from "../backend/services/siteSnapshot.js";

test("database snapshot never restores empty content or exports private plans", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "himkiran-db-source-"));
  try {
    const repos = await createRepositories({
      DB_FILE: path.join(dir, "db.json"),
    });
    await assert.rejects(loadSiteSnapshot(repos), /Missing website document/);
    await repos.content.saveDocument("settings", { brand: "Atlas only test" });
    await repos.content.saveDocument("homepage", {});
    await repos.content.saveDocument("destinationsPage", {});
    const snapshot = await loadSiteSnapshot(repos);
    assert.deepEqual(snapshot.packages, []);
    assert.deepEqual(snapshot.blogs, []);
    assert.deepEqual(snapshot.gallery, []);
    const out = path.join(dir, "snapshot");
    await writeSnapshot(snapshot, out);
    const files = await readdir(out);
    assert.ok(!files.includes("itineraries.json"));
    assert.deepEqual(
      JSON.parse(await readFile(path.join(out, "packages.json"), "utf8")),
      [],
    );
    assert.equal(
      JSON.parse(await readFile(path.join(out, "settings.json"), "utf8")).brand,
      "Atlas only test",
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
