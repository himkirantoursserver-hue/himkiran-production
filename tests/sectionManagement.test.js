import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRepositories } from "../backend/db/drivers/file/index.js";
import { contentView, saveContent } from "../backend/admin/contentViews.js";
import { enquiryTable } from "../backend/admin/enquiryManagement.js";
import { createBlog, updateBlog } from "../backend/services/blogService.js";
import {
  createPackage,
  updatePackage,
} from "../backend/services/packageService.js";
import { buildManifest } from "../backend/services/siteSnapshot.js";
const base = {
  user: { id: "admin", name: "Admin" },
  csrf: "token",
  query: new URLSearchParams(),
};
async function fixture(fn) {
  const dir = await mkdtemp(path.join(tmpdir(), "hk-section-"));
  try {
    await fn(await createRepositories({ DB_FILE: path.join(dir, "db.json") }));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
test("homepage has seven cards, no slider setting; independent saves preserve old and unrelated values", () =>
  fixture(async (repos) => {
    await repos.content.saveDocument("homepage", {
      title: "Original",
      indexTitle: "Old route label",
      introPhotoId: "trip-1",
      galleryTitle: "Old gallery",
    });
    await repos.packages.create({
      id: "trip-1",
      name: "Milam",
      slug: "milam",
      status: "published",
      cover: "/images/milam.webp",
      imageAlt: "Glacier",
    });
    const list = await contentView(repos, "homepage", base);
    assert.equal((list.match(/class="panel section-card"/g) || []).length, 7);
    assert.doesNotMatch(list, /Old route label|name="indexTitle"|type="file"/);
    const edit = await contentView(repos, "homepage", {
      ...base,
      query: new URLSearchParams("edit=intro"),
    });
    assert.match(edit, /data-upload-for="section-image-url"/);
    assert.match(edit, /Milam/);
    assert.match(edit, /Cancel/);
    await Promise.all([
      saveContent(repos, "homepage", {
        section: "intro",
        introLabel: "Our story",
        introTitle: "Mountain tours",
        introText: "Introduction",
        imageSource: "custom",
        customImage: "https://ik.imagekit.io/example/cover.webp",
        imageAlt: "Mountain",
      }),
      saveContent(repos, "homepage", {
        section: "gallery",
        galleryTitle: "New gallery",
      }),
    ]);
    const doc = await repos.content.getDocument("homepage");
    assert.equal(doc.introImage, "https://ik.imagekit.io/example/cover.webp");
    assert.equal(doc.introPhotoId, "");
    assert.equal(doc.galleryTitle, "New gallery");
    assert.equal(doc.indexTitle, "Old route label");
    assert.equal(doc.title, "Original");
    await assert.rejects(
      saveContent(repos, "homepage", { section: "hero", heroTitle: "Bad" }),
      /Invalid website section/,
    );
  }));
test("destinations has three cards and structured Why Choose Us image and points", () =>
  fixture(async (repos) => {
    await repos.content.saveDocument("destinationsPage", {
      title: "Destinations",
      heroTitle: "Old hero",
      listingTitle: "Find destination",
      why: { title: "Why", points: [] },
    });
    await repos.packages.create({
      id: "trip-1",
      name: "Milam",
      slug: "milam",
      status: "published",
      cover: "/images/milam.webp",
    });
    const list = await contentView(repos, "destinationsPage", base);
    assert.equal((list.match(/class="panel section-card"/g) || []).length, 3);
    assert.doesNotMatch(list, /Old hero|Hero heading|Image package ID/);
    await saveContent(repos, "destinationsPage", {
      section: "why",
      "why.title": "Travel with us",
      imageSource: "package",
      imagePackage: "trip-1",
      imageAlt: "Milam",
      pointTitle: ["B", "A"],
      pointText: ["Second", "First"],
    });
    let doc = await repos.content.getDocument("destinationsPage");
    assert.equal(doc.why.imagePackageId, "trip-1");
    assert.deepEqual(doc.why.points, [
      { title: "B", text: "Second" },
      { title: "A", text: "First" },
    ]);
    assert.equal(doc.heroTitle, "Old hero");
    assert.equal(doc.listingTitle, "Find destination");
    await assert.rejects(
      saveContent(repos, "destinationsPage", {
        section: "why",
        "why.title": "bad",
        imageSource: "custom",
        customImage: "javascript:alert(1)",
        imageAlt: "bad",
      }),
      /valid image URL/,
    );
  }));
test("enquiries keep phone plain and move call, WhatsApp and edit icons into Actions", () => {
  const html = enquiryTable(
    [{ id: "one", phone: "9999999999", name: "Customer" }],
    base,
    new URLSearchParams(),
  );
  assert.match(html, /<td>9999999999<\/td>/);
  assert.match(
    html,
    /class="enquiry-actions".*href="tel:9999999999".*wa.me\/919999999999.*aria-label="Edit \/ History"/,
  );
  assert.match(html, /Conversation history/);
});
test("all slug sources generate on create, preserve old on blank update, reject duplicates and retain redirect", () =>
  fixture(async (repos) => {
    const blogForm = {
      title: "Mountain Journey",
      summary: "A long summary",
      content: "<p>Travel</p>",
      status: "published",
    };
    const { blog } = await createBlog(repos, blogForm, []);
    assert.equal(blog.slug, "mountain-journey");
    assert.ok((await createBlog(repos, blogForm, [])).errors.slug);
    assert.equal(
      (
        await updateBlog(
          repos,
          blog.id,
          { ...blogForm, title: "Renamed blog" },
          [],
        )
      ).blog.slug,
      blog.slug,
    );
    const pkgForm = {
      name: "Mountain Tour",
      description: "A long package description",
      category: "Trekking",
      status: "published",
    };
    const { pkg } = await createPackage(repos, pkgForm);
    assert.equal(pkg.slug, "mountain-tour");
    assert.ok((await createPackage(repos, pkgForm)).errors.slug);
    assert.equal(
      (
        await updatePackage(repos, pkg.id, {
          ...pkgForm,
          name: "New package name",
        })
      ).pkg.slug,
      pkg.slug,
    );
    const form = {
      title: "About Us",
      summary: "About our company",
      content: "<p>About</p>",
      status: "published",
    };
    await saveContent(repos, "pages", form);
    const [page] = await repos.content.listCollection("pages");
    assert.equal(page.slug, "about-us");
    await assert.rejects(saveContent(repos, "pages", form), /Duplicate/);
    await saveContent(repos, "pages", {
      ...form,
      key: page.id,
      title: "New title",
    });
    assert.equal(
      (await repos.content.listCollection("pages"))[0].slug,
      "about-us",
    );
    const previous = buildManifest({
      settings: {},
      packages: [pkg],
      blogs: [blog],
      pages: [page],
    });
    await saveContent(repos, "pages", {
      ...form,
      key: page.id,
      slug: "about-company",
    });
    const next = buildManifest(
      {
        settings: {},
        packages: [pkg],
        blogs: [blog],
        pages: await repos.content.listCollection("pages"),
      },
      previous,
    );
    assert.equal(next.redirects["/pages/about-us/"], "/pages/about-company/");
  }));
