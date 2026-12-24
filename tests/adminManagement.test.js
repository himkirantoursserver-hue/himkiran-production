import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { readFileSync } from "node:fs";
import { createRepositories } from "../backend/db/drivers/file/index.js";
import { createContentRepository } from "../backend/db/drivers/mongo/contentRepository.js";
import {
  filterEnquiries,
  enquiryTable,
  saveEnquiry,
} from "../backend/admin/enquiryManagement.js";
import {
  uploadImage,
  UPLOAD_FOLDERS,
} from "../backend/services/uploadService.js";

const sample = {
  id: "a",
  name: "Customer <script>",
  phone: "9999999999",
  email: "c@example.com",
  packageName: "Kailash",
  createdAt: "2026-12-20T20:00:00.000Z",
  status: "contacted",
  size: 2,
};
const admin = { id: "admin-1", name: "Administrator" };

test("search, legacy status, IST date filters and pagination", () => {
  const rows = Array.from({ length: 25 }, (_, i) => ({
    ...sample,
    id: String(i),
  }));
  const f = filterEnquiries(
    rows,
    new URLSearchParams(
      "q=Kailash&status=connected&from=2026-12-21&to=2026-12-21&page=2",
    ),
  );
  assert.equal(f.total, 25);
  assert.equal(f.rows.length, 10);
  assert.equal(filterEnquiries(rows, new URLSearchParams("page=3")).rows.length, 5);
  assert.equal(
    filterEnquiries(rows, new URLSearchParams("status=not_connected")).total,
    0,
  );
  const html = enquiryTable(rows, { csrf: "token" }, new URLSearchParams());
  assert.ok(html.includes("Customer &lt;script&gt;"));
  assert.ok(!html.includes("Customer <script>"));
  assert.ok(html.includes("Conversation history"));
  assert.ok(html.includes("wa.me/919999999999"));
});

test("file database retains original enquiry and every concurrent update", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "hk-enquiries-"));
  try {
    const repos = await createRepositories({
      DB_FILE: path.join(dir, "db.json"),
    });
    await repos.content.saveCollection("enquiries", [
      sample,
      { ...sample, id: "b" },
    ]);
    await Promise.all([
      saveEnquiry(
        repos,
        {
          id: "a",
          status: "connected",
          remark: "First",
          followUpDate: "2026-12-22",
        },
        admin,
      ),
      saveEnquiry(
        repos,
        {
          id: "a",
          status: "follow_up",
          remark: "Second",
          followUpDate: "2026-12-23",
        },
        admin,
      ),
    ]);
    const [a, b] = await repos.content.listCollection("enquiries");
    assert.equal(a.history.length, 2);
    assert.equal(a.history[0].byId, admin.id);
    assert.equal(a.latestRemark, "Second");
    assert.equal(a.email, sample.email);
    assert.deepEqual(b, { ...sample, id: "b" });
    await assert.rejects(
      saveEnquiry(repos, { id: "a", status: "fake" }, admin),
      /Invalid/,
    );
    await assert.rejects(
      saveEnquiry(
        repos,
        { id: "a", status: "connected", followUpDate: "2026-02-30" },
        admin,
      ),
      /Invalid/,
    );
    await assert.rejects(
      saveEnquiry(repos, { id: "missing", status: "connected" }, admin),
      /not found/,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("Mongo enquiry update is atomic, no upsert and no record replacement", async () => {
  let args;
  const repo = createContentRepository({
    collection: () => ({
      updateOne: async (...a) => {
        args = a;
        return { matchedCount: 1 };
      },
    }),
  });
  assert.equal(
    await repo.updateEnquiry(
      "abc",
      { status: "connected" },
      { remark: "Called" },
    ),
    true,
  );
  assert.deepEqual(args, [
    { _id: "enquiries:abc", collection: "enquiries" },
    {
      $set: { "data.status": "connected" },
      $push: { "data.history": { remark: "Called" } },
    },
  ]);
});

test("all media folders use ImageKit upload; unsafe type and size are rejected", async () => {
  const oldFetch = globalThis.fetch,
    key = process.env.IMAGEKIT_PRIVATE_KEY;
  process.env.IMAGEKIT_PRIVATE_KEY = "test-only";
  try {
    const calls = [];
    globalThis.fetch = async (url, args) => {
      calls.push([url, args.body.get("folder"), args.body.get("file").type]);
      return {
        ok: true,
        json: async () => ({ url: "https://ik.imagekit.io/test/image.webp" }),
      };
    };
    const bytes = Buffer.from("524946460400000057454250", "hex");
    for (const folder of UPLOAD_FOLDERS)
      assert.match(await uploadImage(bytes, "image.webp", folder), /^https:/);
    assert.deepEqual(
      calls.map((v) => v[1]),
      ["/blogs", "/packages", "/gallery", "/pages", "/settings"],
    );
    assert.ok(
      calls.every(
        (v) => v[0] === "https://upload.imagekit.io/api/v1/files/upload",
      ),
    );
    await assert.rejects(
      uploadImage(Buffer.from("not image"), "x.png"),
      /Only JPG/,
    );
    await assert.rejects(
      uploadImage(Buffer.alloc(5 * 1024 * 1024 + 1), "x.png"),
      /5 MB/,
    );
  } finally {
    globalThis.fetch = oldFetch;
    if (key === undefined) delete process.env.IMAGEKIT_PRIVATE_KEY;
    else process.env.IMAGEKIT_PRIVATE_KEY = key;
  }
});

test("login and reset pages load the shared password toggle script", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  assert.match(
    read("../backend/admin/views.js"),
    /function loginView[\s\S]*adminAssetUrl\("admin.js"\)/,
  );
  assert.match(
    read("../backend/admin/passwordResetViews.js"),
    /adminAssetUrl\("admin.js"\)/,
  );
  assert.match(
    read("../backend/admin/assets/admin.js"),
    /querySelectorAll\('input\[type="password"\]'\)/,
  );
  assert.match(read("../backend/admin/assets/admin.js"), /aria-pressed/);
});

test("gallery and FAQ use compact listing, separate forms and preserve existing records", async () => {
  const { contentView, saveContent } =
    await import("../backend/admin/contentViews.js");
  const dir = await mkdtemp(path.join(tmpdir(), "hk-admin-content-"));
  try {
    const repos = await createRepositories({
      DB_FILE: path.join(dir, "db.json"),
    });
    const gallery = {
      id: "g1",
      caption: "Glacier",
      alt: "Mountain",
      image: "/images/cover.webp",
      packageId: "",
    };
    const faq = { question: "Question one?", answer: "First answer" };
    const faq2 = { question: "Question two?", answer: "Second answer" };
    await repos.content.saveCollection("gallery", [gallery]);
    await repos.content.saveCollection("faqs", [faq, faq2], {
      keyField: "question",
    });
    const base = { user: admin, csrf: "token", query: new URLSearchParams() };
    const list = await contentView(repos, "gallery", base);
    assert.match(list, /\+ Add Gallery Image/);
    assert.match(list, /class="gallery-thumb"/);
    assert.match(list, /data-confirm="Delete this record\?"/);
    assert.doesNotMatch(list, /type="file"/);
    const edit = await contentView(repos, "gallery", {
      ...base,
      query: new URLSearchParams("edit=g1"),
    });
    assert.match(edit, /data-folder="gallery"/);
    assert.match(edit, /value="g1"/);
    const add = await contentView(repos, "gallery", {
      ...base,
      query: new URLSearchParams("add=1"),
    });
    assert.match(add, /<h2>Add<\/h2>/);
    const faqList = await contentView(repos, "faqs", base);
    assert.match(faqList, /\+ Add FAQ/);
    assert.match(faqList, /Move FAQ down/);
    assert.doesNotMatch(faqList, /<textarea/);
    await saveContent(repos, "faqs", { key: faq.question, action: "down" });
    assert.deepEqual(await repos.content.listCollection("faqs"), [faq2, faq]);
    await saveContent(repos, "gallery", {
      key: gallery.id,
      action: "save",
      ...gallery,
      caption: "Updated",
    });
    assert.deepEqual(await repos.content.listCollection("gallery"), [
      { ...gallery, caption: "Updated" },
    ]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("settings and website page editor have authenticated ImageKit upload controls", async () => {
  const { contentView } = await import("../backend/admin/contentViews.js");
  const repos = {
    content: {
      getDocument: async () => ({ logo: "/images/logo.webp" }),
      listCollection: async () => [],
    },
    packages: { findAll: async () => [] },
  };
  const base = { user: admin, csrf: "token", query: new URLSearchParams() };
  const settings = await contentView(repos, "settings", base);
  assert.match(settings, /data-upload-for="logo" data-folder="settings"/);
  assert.match(
    settings,
    /data-upload-for="defaultShareImage" data-folder="settings"/,
  );
  assert.match(settings, /data-csrf="token"/);
  const pages = await contentView(repos, "pages", base);
  assert.match(pages, /data-rich-editor/);
  assert.match(pages, /ckeditor\.js/);
  assert.match(pages, /content-form\.js/);
  const homepage = await contentView(repos, "homepage", base);
  assert.match(homepage, /Edit Introduction/);
  assert.doesNotMatch(homepage, /Introduction image package ID/);
});

test("gallery and FAQ pagination keeps complete edit and ordering context", async () => {
  const { contentView, contentExists } = await import("../backend/admin/contentViews.js");
  const gallery = Array.from({ length: 16 }, (_, i) => ({ id: "g" + (i + 1), caption: "Photo " + (i + 1), alt: "Alt " + (i + 1), image: "" }));
  const faqs = Array.from({ length: 12 }, (_, i) => ({ question: "Question " + (i + 1), answer: "Answer " + (i + 1) }));
  const repos = { content: { listCollection: async (name) => name === "gallery" ? gallery : faqs }, packages: { findAll: async () => [] } };
  const base = { user: admin, csrf: "token", query: new URLSearchParams("page=2") };
  const list = await contentView(repos, "gallery", base);
  assert.match(list, /Showing 11–16 of 16 entries/);
  assert.match(list, /Photo 16/);
  assert.doesNotMatch(list, /<td>Photo 1<\/td>/);
  assert.match(list, /edit=g16&amp;page=2/);
  assert.doesNotMatch(list, /href="\/admin\/content\/pages"/);
  assert.equal(contentExists("pages"), false);
  const edit = await contentView(repos, "gallery", { ...base, query: new URLSearchParams("edit=g16&page=2") });
  assert.match(edit, /action="\/admin\/content\/gallery\?edit=g16&amp;page=2"/);
  const faqList = await contentView(repos, "faqs", base);
  assert.match(faqList, /<tr><td>11<\/td>/);
  assert.match(faqList, /Move FAQ up/);
});

test("gallery bulk view offers multi-file input, package filter and only empty matching slot options", async () => {
  const { contentView } = await import("../backend/admin/contentViews.js");
  const gallery = [
    { id: "empty-a", packageId: "p1", caption: "Empty first", alt: "First", image: "" },
    { id: "full-a", packageId: "p1", caption: "Full first", alt: "First", image: "https://example.com/a.jpg" },
    { id: "empty-b", packageId: "p2", caption: "Empty second", alt: "Second", image: "" },
  ];
  const repos = { content: { listCollection: async () => gallery }, packages: { findAll: async () => [{ id: "p1", name: "First trip" }, { id: "p2", name: "Second trip" }] } };
  const base = { user: admin, csrf: "token", query: new URLSearchParams("package=p1") };
  const list = await contentView(repos, "gallery", base);
  assert.match(list, /package=p1&amp;bulk=1/);
  assert.match(list, /Empty first/);
  assert.doesNotMatch(list, /Empty second/);
  const bulk = await contentView(repos, "gallery", { ...base, query: new URLSearchParams("package=p1&bulk=1") });
  assert.match(bulk, /type="file" multiple/);
  assert.match(bulk, /id="gallery-package"/);
  assert.match(bulk, /empty-a/);
  assert.doesNotMatch(bulk, /full-a/);
  assert.match(bulk, /gallery-bulk\.js\?v=/);
});
