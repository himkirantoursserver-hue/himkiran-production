// scripts/db-check.mjs
// Verifies that the selected DB_DRIVER behaves exactly as the repository contract says.
// Run it after configuring MongoDB, and again after adding a new driver (e.g. PostgreSQL).
// It only touches records whose names start with "__dbcheck", and removes them afterwards.
import "../backend/loadEnv.js";
import assert from "node:assert/strict";
import { closeRepositories, getRepositories } from "../backend/db/index.js";

const stamp = Date.now();
const email = `__dbcheck-${stamp}@example.com`;
const slug = `__dbcheck-${stamp}`;
const collection = `__dbcheck_items_${stamp}`;
const document = `__dbcheck_doc_${stamp}`;
let passed = 0;
const ok = (name) => console.log("  ok  " + name) || passed++;

let repos;
const created = { userId: null, blogId: null, packageId: null };

try {
  console.log(`Driver: ${process.env.DB_DRIVER || "mongo"}`);
  repos = await getRepositories();

  // users
  const user = await repos.users.create({
    email: email.toUpperCase(),
    name: "Check",
    passwordHash: "x",
    role: "admin",
  });
  created.userId = user.id;
  assert.equal(typeof user.id, "string");
  assert.equal(user.email, email.toLowerCase());
  ok("users.create lower-cases the email and returns a string id");
  assert.equal((await repos.users.findByEmail(email))?.id, user.id);
  assert.equal(
    (await repos.users.findById(user.id))?.email,
    email.toLowerCase(),
  );
  ok("users.findByEmail / findById");
  await assert.rejects(
    () => repos.users.create({ email, name: "Dup", passwordHash: "x" }),
    { code: "DUPLICATE" },
  );
  ok("users.create rejects duplicates with code DUPLICATE");
  assert.equal(await repos.users.updatePasswordHash(user.id, "y"), true);
  assert.equal((await repos.users.findById(user.id)).passwordHash, "y");
  ok("users.updatePasswordHash");

  // blogs
  const now = new Date().toISOString();
  const blog = await repos.blogs.create({
    id: slug,
    slug,
    title: "Check",
    summary: "Check summary",
    packageId: "",
    status: "draft",
    content: "<p>Hi</p>",
    featuredImage: "",
    featuredImageAlt: "",
    createdAt: now,
    updatedAt: now,
  });
  created.blogId = blog.id;
  assert.equal((await repos.blogs.findBySlug(slug))?.id, blog.id);
  assert.equal((await repos.blogs.findById(blog.id))?.slug, slug);
  ok("blogs.create / findBySlug / findById");
  await assert.rejects(() => repos.blogs.create({ ...blog, id: slug + "-2" }), {
    code: "DUPLICATE",
  });
  ok("blogs.create rejects a duplicate slug with code DUPLICATE");
  const updated = await repos.blogs.update(blog.id, {
    title: "Changed",
    status: "published",
  });
  assert.equal(updated.title, "Changed");
  assert.equal(updated.status, "published");
  assert.equal(updated.slug, slug);
  assert.equal(await repos.blogs.update("__missing__", { title: "x" }), null);
  ok("blogs.update returns the changed blog (null if missing)");
  assert.ok((await repos.blogs.findAll()).some((b) => b.id === blog.id));
  assert.ok((await repos.blogs.count()) >= 1);
  ok("blogs.findAll / count");
  let r = await repos.blogs.saveMany([{ ...blog, title: "Seeded" }], {
    overwrite: false,
  });
  assert.deepEqual(r, { inserted: 0, updated: 0, skipped: 1 });
  assert.equal((await repos.blogs.findById(blog.id)).title, "Changed");
  r = await repos.blogs.saveMany([{ ...blog, title: "Seeded" }], {
    overwrite: true,
  });
  assert.deepEqual(r, { inserted: 0, updated: 1, skipped: 0 });
  assert.equal((await repos.blogs.findById(blog.id)).title, "Seeded");
  ok("blogs.saveMany keeps existing records unless overwrite is true");

  // packages
  const pkgSlug = `__dbcheck-pkg-${stamp}`;
  const pkgBase = {
    id: pkgSlug,
    slug: pkgSlug,
    name: "Check pkg",
    title: "Check pkg",
    category: "Trekking",
    description: "Check description",
    region: "",
    departure: "",
    duration: "",
    price: "",
    status: "draft",
    featured: false,
    sortOrder: 99999,
    banner: "",
    mobileBanner: "",
    cover: "",
    shareImage: "",
    imageAlt: "",
    seoTitle: "",
    seoDescription: "",
    longDescription: "<p>Hi</p>",
    nearbyPlaces: [{ name: "Place", description: "Desc" }],
    createdAt: now,
    updatedAt: now,
  };
  const pkg = await repos.packages.create(pkgBase);
  created.packageId = pkg.id;
  assert.equal((await repos.packages.findBySlug(pkgSlug))?.id, pkg.id);
  assert.deepEqual(
    (await repos.packages.findById(pkg.id)).nearbyPlaces,
    pkgBase.nearbyPlaces,
  );
  ok("packages.create / findBySlug / findById (nested places kept)");
  await assert.rejects(
    () => repos.packages.create({ ...pkgBase, id: pkgSlug + "-2" }),
    { code: "DUPLICATE" },
  );
  ok("packages.create rejects a duplicate slug with code DUPLICATE");
  const changed = await repos.packages.update(pkg.id, {
    name: "Changed",
    featured: true,
  });
  assert.equal(changed.name, "Changed");
  assert.equal(changed.featured, true);
  assert.equal(await repos.packages.update("__missing__", { name: "x" }), null);
  ok("packages.update returns the changed package (null if missing)");
  const all = await repos.packages.findAll();
  assert.ok(all.some((p) => p.id === pkg.id));
  assert.equal(
    all.at(-1).id,
    pkg.id,
    "findAll must be ordered by sortOrder ascending",
  );
  assert.ok((await repos.packages.count()) >= 1);
  ok("packages.findAll is ordered by sortOrder / count");
  r = await repos.packages.saveMany([{ ...pkgBase, name: "Seeded" }], {
    overwrite: false,
  });
  assert.deepEqual(r, { inserted: 0, updated: 0, skipped: 1 });
  r = await repos.packages.saveMany([{ ...pkgBase, name: "Seeded" }], {
    overwrite: true,
  });
  assert.deepEqual(r, { inserted: 0, updated: 1, skipped: 0 });
  assert.equal((await repos.packages.findById(pkg.id)).name, "Seeded");
  ok("packages.saveMany keeps existing records unless overwrite is true");

  // content
  const items = [
    { id: "b", n: 2 },
    { id: "a", n: 1 },
  ];
  assert.deepEqual(await repos.content.saveCollection(collection, items), {
    inserted: 2,
    updated: 0,
    skipped: 0,
  });
  assert.deepEqual(
    (await repos.content.listCollection(collection)).map((i) => i.id),
    ["b", "a"],
  );
  ok("content.saveCollection / listCollection keep the original order");
  assert.deepEqual(
    await repos.content.saveCollection(collection, [{ id: "a", n: 9 }]),
    { inserted: 0, updated: 0, skipped: 1 },
  );
  assert.deepEqual(
    await repos.content.saveCollection(collection, [{ id: "a", n: 9 }], {
      overwrite: true,
    }),
    { inserted: 0, updated: 1, skipped: 0 },
  );
  ok("content.saveCollection skips or overwrites as asked");
  assert.equal(
    await repos.content.saveDocument(document, { a: 1 }),
    "inserted",
  );
  assert.equal(await repos.content.saveDocument(document, { a: 2 }), "skipped");
  assert.equal(
    await repos.content.saveDocument(document, { a: 3 }, { overwrite: true }),
    "updated",
  );
  assert.deepEqual(await repos.content.getDocument(document), { a: 3 });
  assert.equal(await repos.content.getDocument("__missing__"), null);
  ok("content.saveDocument / getDocument");

  console.log(`\nAll ${passed} checks passed.`);
} catch (error) {
  console.error("\nCHECK FAILED: " + error.message);
  process.exitCode = 1;
} finally {
  if (repos) {
    await repos.content.deleteCollection(collection).catch(() => {});
    await repos.content.deleteDocument(document).catch(() => {});
    if (created.blogId)
      await repos.blogs.delete(created.blogId).catch(() => {});
    if (created.packageId)
      await repos.packages.delete(created.packageId).catch(() => {});
    if (created.userId)
      await repos.users.delete(created.userId).catch(() => {});
  }
  await closeRepositories();
}
