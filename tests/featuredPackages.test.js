import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRepositories } from "../backend/db/drivers/file/index.js";
import {
  createPackage,
  updatePackage,
} from "../backend/services/packageService.js";
import {
  packageFormView,
  packagesView,
} from "../backend/admin/packageViews.js";
import {
  FEATURED_LIMIT_ERROR,
  selectHeroPackages,
} from "../shared/featuredPackages.js";

const form = (name, featured = true, status = "published") => ({
  name,
  category: "Trekking",
  description: "A complete journey description.",
  featured: featured ? "on" : undefined,
  status,
});

test("five featured slots, concurrent edits, draft reservations and non-featured publishing", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "himkiran-featured-"));
  try {
    const repos = await createRepositories({
      DB_FILE: path.join(dir, "db.json"),
    });
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        createPackage(repos, form("Package " + i)),
      ),
    );
    assert.equal(results.filter((r) => r.pkg).length, 5);
    assert.equal(
      results.filter((r) => r.errors?.featured === FEATURED_LIMIT_ERROR).length,
      3,
    );
    const normal = (await createPackage(repos, form("Normal package", false)))
      .pkg;
    assert.equal(normal.status, "published");
    assert.equal(
      (await updatePackage(repos, normal.id, form(normal.name))).errors
        .featured,
      FEATURED_LIMIT_ERROR,
    );
    const first = results[0].pkg;
    assert.ok(
      (await updatePackage(repos, first.id, form(first.name, true, "draft")))
        .pkg,
    );
    assert.equal(selectHeroPackages(await repos.packages.findAll()).length, 4);
    assert.equal(
      (await createPackage(repos, form("New featured"))).errors.featured,
      FEATURED_LIMIT_ERROR,
    );
    assert.ok(
      (await updatePackage(repos, first.id, form(first.name, false, "draft")))
        .pkg,
    );
    assert.ok((await updatePackage(repos, normal.id, form(normal.name))).pkg);
    assert.equal(selectHeroPackages(await repos.packages.findAll()).length, 5);
    const all = await repos.packages.findAll();
    const base = { user: { name: "Admin" }, csrf: "test" };
    assert.match(
      packageFormView({ ...base, mode: "new", allPackages: all }),
      /data-featured-limit="true"/,
    );
    assert.match(
      packageFormView({ ...base, mode: "edit", pkg: normal, allPackages: all }),
      /data-featured-limit="false"/,
    );
    assert.match(
      packagesView({ ...base, packages: all }),
      /5 \/ 5 featured slots/,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("only published featured packages appear in hero; legacy overflow is capped", () => {
  const packages = [
    { id: "draft", featured: true, status: "draft" },
    { id: "normal", featured: false, status: "published" },
    ...Array.from({ length: 7 }, (_, i) => ({
      id: String(i),
      featured: true,
      status: "published",
    })),
  ];
  assert.deepEqual(
    selectHeroPackages(packages).map((p) => p.id),
    ["0", "1", "2", "3", "4"],
  );
  assert.equal(packages.length, 9);
});
