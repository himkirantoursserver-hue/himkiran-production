// scripts/seed-data.mjs
// Explicit, one-time import from the archived seed inputs. Never invoked by runtime or builds.
// Run: npm run seed:data              (adds only what is missing; never touches edited records)
//      npm run seed:data -- --reset   (overwrites matching records with the file contents)
import "../backend/loadEnv.js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { closeRepositories, getRepositories } from "../backend/db/index.js";
import { longDescriptionToHtml } from "../backend/services/packageService.js";

const overwrite = process.argv.includes("--reset");
const read = async (name) =>
  JSON.parse(
    await readFile(path.resolve("scripts/seed-input", name + ".json"), "utf8"),
  );
const escapeHtml = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

// Other array files -> one record per item. keyField is the unique field of each item.
const collections = [
  { file: "gallery", keyField: "id" },
  { file: "faqs", keyField: "question" },
  { file: "itineraries", keyField: "id" },
  { file: "pages", keyField: "id" },
];
// Object files -> a single record each.
const documents = ["settings", "homepage", "destinationsPage"];

const line = (label, text) => console.log(label.padEnd(24) + text);
const summary = (r) =>
  `${r.inserted} added, ${r.updated} updated, ${r.skipped} skipped`;

try {
  const repos = await getRepositories();
  if (!overwrite && (await repos.content.getDocument("seedCompleted"))) {
    console.log(
      "Initial content already imported; no deleted data will be recreated.",
    );
  } else {
    console.log(
      overwrite
        ? "Seeding with --reset (existing records are overwritten)\n"
        : "Seeding (existing records are kept)\n",
    );

    // Blogs: the old "paragraphs" array becomes editable HTML for the editor.
    const blogFile = await read("blogs");
    const now = Date.now();
    const blogs = blogFile.map((blog, index) => {
      const createdAt = new Date(now - index * 1000).toISOString(); // keeps the file's order (first = newest)
      const content =
        blog.content ||
        "<h2>Planning notes</h2>" +
          (blog.paragraphs || [])
            .map((p) => `<p>${escapeHtml(p)}</p>`)
            .join("");
      return {
        id: blog.id || blog.slug,
        slug: blog.slug,
        title: blog.title,
        summary: blog.summary,
        packageId: blog.packageId || "",
        status: blog.status || "draft",
        content,
        featuredImage: blog.featuredImage || "",
        featuredImageAlt: blog.featuredImageAlt || "",
        createdAt,
        updatedAt: createdAt,
      };
    });
    line(
      "blogs.json",
      summary(await repos.blogs.saveMany(blogs, { overwrite })),
    );

    // Packages: the old paragraph array becomes editable HTML for the editor.
    const packageFile = await read("packages");
    const packages = packageFile.map((pkg, index) => {
      const createdAt = new Date(now - index * 1000).toISOString();
      return {
        ...pkg,
        title: pkg.title || pkg.name,
        longDescription: longDescriptionToHtml(pkg.longDescription),
        nearbyPlaces: pkg.nearbyPlaces || [],
        createdAt,
        updatedAt: createdAt,
      };
    });
    line(
      "packages.json",
      summary(await repos.packages.saveMany(packages, { overwrite })),
    );

    for (const { file, keyField } of collections) {
      const items = await read(file);
      line(
        file + ".json",
        summary(
          await repos.content.saveCollection(file, items, {
            keyField,
            overwrite,
          }),
        ),
      );
    }
    for (const file of documents) {
      line(
        file + ".json",
        await repos.content.saveDocument(file, await read(file), { overwrite }),
      );
    }
    await repos.content.saveDocument(
      "seedCompleted",
      { at: new Date().toISOString() },
      { overwrite: true },
    );
    console.log("\nDone.");
  }
} catch (error) {
  console.error("Seed data failed: " + error.message);
  process.exitCode = 1;
} finally {
  await closeRepositories();
}
