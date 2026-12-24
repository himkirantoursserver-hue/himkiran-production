import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { planDestinationUpdates } from "../scripts/update-destination-content.mjs";

const data = JSON.parse(readFileSync(new URL("../scripts/destination-content.json", import.meta.url), "utf8"));
const docs = data.map(({ _id, slug }) => ({
  _id, slug, name: "Original name", title: "Old title",
  banner: "https://example.com/photo.jpg", featured: true, price: "Old price",
  status: "published", itinerary: "Existing commercial itinerary",
}));
test("destination updates only change approved content and keep records and media intact", () => {
  const plans = planDestinationUpdates(data, docs);
  assert.equal(plans.length, 4);
  for (const { patch, existing } of plans) {
    assert.deepEqual(Object.keys(patch).sort(), [
      "title", "description", "longDescription", "travelNotes",
      "nearbyPlaces", "seoTitle", "seoDescription",
    ].sort());
    assert.equal(({ ...existing, ...patch }).banner, existing.banner);
    assert.equal(({ ...existing, ...patch }).itinerary, existing.itinerary);
  }
  assert.ok(!JSON.stringify(plans[0].patch).includes("Birthi Falls"));
  assert.ok(plans[3].patch.nearbyPlaces.some(({ name }) => name === "Birthi Falls"));
  const updated = plans.map(({ existing, patch }) => ({ ...existing, ...patch }));
  assert.ok(planDestinationUpdates(data, updated).every(({ patch }) => !Object.keys(patch).length));
});
test("missing records, changed slugs, unsafe content and unapproved fields fail the entire plan", () => {
  assert.throws(() => planDestinationUpdates(data, docs.slice(1)), /Missing or changed/);
  assert.throws(() => planDestinationUpdates(data, docs.map((d) => ({ ...d, slug: "other" }))), /Missing or changed/);
  const bad = structuredClone(data);
  bad[0].banner = "wrong";
  assert.throws(() => planDestinationUpdates(bad, docs), /unexpected field/);
  delete bad[0].banner;
  bad[0].longDescription = "<img src=x onerror=alert(1)>";
  assert.throws(() => planDestinationUpdates(bad, docs), /unsupported HTML/);
  assert.throws(() => planDestinationUpdates([data[0], data[0], ...data.slice(2)], docs), /duplicate/);
});
test("destination hero image and content flow separately with responsive headings", () => {
  const css = readFileSync(new URL("../src/pages/PackageDetailPage.css", import.meta.url), "utf8");
  const jsx = readFileSync(new URL("../src/pages/PackageDetailPage.jsx", import.meta.url), "utf8");
  assert.match(jsx, /<picture className="hk-package-scenic">[\s\S]*?<\/picture>[\s\S]*?<div className="hk-package-heading">/);
  assert.match(css, /height: clamp\(350px, 62vh, 740px\)/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.hk-package-hero \.hk-package-scenic \{\s*height: clamp\(270px, 83vw, 465px\)/);
  assert.match(css, /object-position: center 47%/);
  assert.doesNotMatch(css, /height:\s*100s?vh/);
  assert.match(css, /font-size: 35px/);
  assert.match(css, /font-size: 26px/);
  assert.doesNotMatch(css, /hk-package-hero::after|position:\s*absolute/);
});
