import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { saveGalleryBatch } from "../backend/services/galleryBatch.js";
import { createRepositories as fileRepos } from "../backend/db/drivers/file/index.js";
import { createContentRepository } from "../backend/db/drivers/mongo/contentRepository.js";

const item = (n, slotId = "") => ({
  clientId: "12345678-0000-4000-8000-" + String(n).padStart(12, "0"),
  slotId, caption: "Caption " + n, alt: "ALT " + n,
  image: "https://ik.imagekit.io/test/gallery/" + n + ".jpg",
});
const initial = [
  { id: "slot-1", packageId: "trip-1", caption: "Old caption", alt: "Old alt", image: "" },
  { id: "occupied", packageId: "trip-1", caption: "Existing", alt: "Existing", image: "https://ik.imagekit.io/test/existing.jpg" },
  { id: "other", packageId: "trip-2", caption: "Other", alt: "Other", image: "" },
];
async function fixture(fn) {
  const dir = await mkdtemp(path.join(tmpdir(), "gallery-bulk-"));
  try {
    const repos = await fileRepos({ DB_FILE: path.join(dir, "db.json") });
    await repos.packages.create({ id: "trip-1", slug: "trip-1", name: "Trip 1" });
    await repos.content.saveCollection("gallery", initial);
    await fn(repos);
  } finally { await rm(dir, { recursive: true, force: true }); }
}
test("bulk fills slots and appends new images, maintaining order and existing records, retry is idempotent", () => fixture(async repos => {
  const body = { packageId: "trip-1", entries: [item(1, "slot-1"), item(2)] };
  assert.ok((await saveGalleryBatch(repos, body)).every(r => r.ok));
  assert.ok((await saveGalleryBatch(repos, body)).every(r => r.ok));
  const rows = await repos.content.listCollection("gallery");
  assert.equal(rows.length, 4);
  assert.equal(rows[0].image, item(1).image);
  assert.deepEqual(rows.slice(1,3), initial.slice(1,3));
  assert.equal(rows[3].caption, "Caption 2");
}));
test("occupied and foreign slots reject without overwriting; other rows succeed", () => fixture(async repos => {
  const results = await saveGalleryBatch(repos, { packageId: "trip-1", entries: [item(1,"occupied"),item(2,"other"),item(3)] });
  assert.deepEqual(results.map(r => r.ok), [false,false,true]);
  const rows = await repos.content.listCollection("gallery");
  assert.deepEqual(rows.slice(0,3), initial);
}));
test("preflight rejects duplicate slot, invalid package, bad image and over-limit batch", () => fixture(async repos => {
  for (const body of [
    { packageId: "trip-1", entries: [item(1,"slot-1"),item(2,"slot-1")] },
    { packageId: "trip-2", entries: [item(1)] },
    { packageId: "trip-1", entries: [item(1,"slot-1"), { ...item(2), clientId: item(1).clientId }] },
    { packageId: "trip-1", entries: [{ ...item(1), image: "javascript:bad" }] },
    { packageId: "trip-1", entries: Array.from({length:21}, (_,i)=>item(i)) },
  ]) await assert.rejects(() => saveGalleryBatch(repos, body));
  assert.deepEqual(await repos.content.listCollection("gallery"), initial);
}));
test("simultaneous slot fills cannot overwrite a successful image", () => fixture(async repos => {
  const both = await Promise.all([1,2].map(n => saveGalleryBatch(repos, { packageId: "trip-1", entries: [item(n,"slot-1")] })));
  assert.equal(both.flat().filter(r => r.ok).length, 1);
}));
test("Mongo slot writes match the package and blank image only", async () => {
  const calls = [];
  const repo = createContentRepository({ collection: () => ({
    updateOne: async (...args) => { calls.push(args); return { matchedCount: 1 }; },
  }) });
  const row = { id: "slot-1", packageId: "trip-1", image: item(1).image, caption: "C", alt: "A" };
  assert.equal(await repo.writeGalleryItem(row, "slot"), true);
  assert.deepEqual(calls[0], [{ _id: "gallery:slot-1", collection: "gallery", "data.packageId": "trip-1", "data.image": { $in: ["", null] } }, { $set: { data: row } }]);
});
