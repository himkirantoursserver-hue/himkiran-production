import test from "node:test";
import assert from "node:assert/strict";
import { planGallerySlots } from "../scripts/fill-gallery-slots.mjs";
import { loadSiteSnapshot } from "../backend/services/siteSnapshot.js";

const docs = [
  { _id: "trip-1", slug: "milam-glacier" },
  { _id: "trip-2", slug: "adi-kailash-yatra" },
  { _id: "trip-3", slug: "om-parvat" },
  { _id: "trip-4", slug: "khaliya-top" },
];
test("gallery slot plan adds 16 distinct blank records and is repeatable", () => {
  const { additions } = planGallerySlots(docs, []);
  assert.equal(additions.length, 16);
  assert.equal(new Set(additions.map((r) => r._id)).size, 16);
  assert.ok(additions.every((r) => r.data.alt && r.data.caption && r.data.image === ""));
  assert.equal(planGallerySlots(docs, additions).additions.length, 0);
});
test("existing photos are counted, unchanged, and positions are appended", () => {
  const existing = [{ _id: "gallery:old", position: 12, data: { id: "old", packageId: "trip-1", caption: "MILAM GLACIER", image: "https://example.com/old.jpg" } }];
  const before = structuredClone(existing);
  const { additions } = planGallerySlots(docs, existing);
  assert.equal(additions.length, 15);
  assert.equal(additions[0].position, 13);
  assert.equal(additions.filter((r) => r.data.packageId === "trip-1").length, 3);
  assert.ok(!additions.some((r) => r.data.packageId === "trip-1" && r.data.caption === "Milam Glacier"));
  assert.deepEqual(existing, before);
});
test("identity mismatches stop the entire plan", () => {
  assert.throws(() => planGallerySlots(docs.slice(1), []), /Missing or changed package identity/);
});
test("public snapshot skips pending and invalid gallery images, but retains uploaded images", async () => {
  const gallery = [
    { id: "pending", packageId: "trip-1", image: "" },
    { id: "missing", packageId: "trip-1" },
    { id: "bad", packageId: "trip-1", image: "javascript:bad" },
    { id: "ready", packageId: "trip-1", image: "https://ik.imagekit.io/demo/test.webp" },
    { id: "legacy", image: "/images/gallery/photo.jpg" },
    { id: "draft", packageId: "trip-2", image: "https://ik.imagekit.io/demo/test.webp" },
  ];
  const repos = {
    content: { getDocument: async () => ({}), listCollection: async (name) => name === "gallery" ? gallery : [] },
    packages: { findAll: async () => [{ id: "trip-1", status: "published" }, { id: "trip-2", status: "draft" }] },
    blogs: { findAll: async () => [] },
  };
  assert.deepEqual((await loadSiteSnapshot(repos)).gallery.map((r) => r.id), ["ready", "legacy"]);
  assert.equal(gallery.length, 6);
});
