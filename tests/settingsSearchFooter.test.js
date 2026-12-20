import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRepositories } from "../backend/db/drivers/file/index.js";
import { contentView, saveContent } from "../backend/admin/contentViews.js";
import { configuredSocials, socialPlatform } from "../shared/socialLinks.js";
import { searchPackages } from "../shared/packageSearch.js";
import { paginatePackages } from "../shared/packagePagination.js";

const base = {
  user: { id: "admin", name: "Admin" },
  csrf: "token",
  query: new URLSearchParams(),
};

test("GTM is disabled and cannot be changed through settings submissions; five social fields preserve legacy data", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "hk-settings-"));
  try {
    const repos = await createRepositories({
      DB_FILE: path.join(dir, "db.json"),
    });
    const oldSocials = [
      { name: "Legacy label", url: "https://www.instagram.com/ourpage/" },
      { name: "Twitter", url: "https://twitter.com/old" },
      { name: "Other", url: "https://example.test/legacy" },
    ];
    await repos.content.saveDocument("settings", {
      brand: "Himkiran",
      gtm: "GTM-PCZF8KNG",
      phone: "1234567890",
      whatsapp: "919999999999",
      socials: oldSocials,
    });
    const html = await contentView(repos, "settings", base);
    assert.match(html, /value="GTM-PCZF8KNG" readonly disabled/);
    assert.doesNotMatch(html, /name="gtm"/);
    for (const platform of [
      "instagram",
      "facebook",
      "youtube",
      "linkedin",
      "x",
    ])
      assert.match(html, new RegExp('name="social_' + platform + '"'));
    assert.match(html, /https:\/\/twitter.com\/old/);
    await saveContent(repos, "settings", {
      gtm: "GTM-ATTACK",
      socials: "fake",
      social_facebook: "https://www.facebook.com/company",
      social_x: "",
    });
    const doc = await repos.content.getDocument("settings");
    assert.equal(doc.gtm, "GTM-PCZF8KNG");
    assert.equal(doc.phone, "1234567890");
    assert.equal(doc.whatsapp, "919999999999");
    assert.deepEqual(doc.socials, [
      oldSocials[0],
      oldSocials[2],
      { name: "Facebook", url: "https://www.facebook.com/company" },
    ]);
    assert.deepEqual(
      configuredSocials(doc.socials).map((s) => s.id),
      ["instagram", "facebook"],
    );
    await assert.rejects(
      saveContent(repos, "settings", {
        social_instagram: "https://instagram.com.evil.test/",
      }),
      /valid HTTPS Instagram/,
    );
    assert.deepEqual(await repos.content.getDocument("settings"), doc);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("social URL validation checks destination host and safe HTTPS scheme", () => {
  for (const url of [
    "javascript:alert(1)",
    "http://instagram.com",
    "https://instagram.com.evil.test",
    "https://evil.test/?url=instagram.com",
    "https://user:pass@instagram.com/",
  ])
    assert.equal(socialPlatform(url), null);
  assert.equal(
    socialPlatform("https://www.youtube.com/@channel").id,
    "youtube",
  );
  assert.equal(socialPlatform("https://x.com/profile").id, "x");
  assert.deepEqual(configuredSocials(undefined), []);
});
test("live package search is case-insensitive, multi-keyword, category-aware and applied before pagination", () => {
  const trips = Array.from({ length: 15 }, (_, i) => ({
    id: i,
    name: "Trip " + i,
    category: "Trekking",
    region: "Kumaon",
    departure: "Haldwani",
    description: "Mountain journey",
  }));
  trips.push({
    id: 15,
    name: "Adi Kailash Yatra",
    category: "Pilgrimage",
    region: "Kumaon",
    departure: "Haldwani",
    description: "Sacred valleys",
  });
  assert.equal(searchPackages(trips, "All", " KAILASH ")[0].id, 15);
  assert.equal(searchPackages(trips, "Trekking", "kailash").length, 0);
  assert.equal(
    searchPackages(trips, "Pilgrimage", "kailash HALDWANI").length,
    1,
  );
  assert.equal(searchPackages(trips, "All", "kumaon").length, 16);
  assert.equal(
    paginatePackages(searchPackages(trips, "All", "kumaon"), 2, 12).items
      .length,
    4,
  );
  assert.equal(
    paginatePackages(searchPackages(trips, "All", "kailash"), 1, 12).items[0]
      .id,
    15,
  );
  assert.deepEqual(searchPackages(trips, "All", ""), trips);
});
