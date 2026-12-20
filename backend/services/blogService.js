// backend/services/blogService.js
import { randomUUID } from "node:crypto";
import sanitizeHtml from "sanitize-html";

export const STATUSES = ["draft", "published"];

export function slugify(text) {
  return String(text || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

// The editor is trusted, but the HTML is shown on the public site, so it is cleaned anyway.
export function sanitizeContent(html) {
  return sanitizeHtml(String(html || ""), {
    allowedTags: [
      "h2",
      "h3",
      "h4",
      "p",
      "br",
      "hr",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "s",
      "a",
      "ul",
      "ol",
      "li",
      "blockquote",
      "figure",
      "figcaption",
      "img",
      "table",
      "thead",
      "tbody",
      "tr",
      "th",
      "td",
    ],
    allowedAttributes: {
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "width", "height"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan"],
      figure: ["class"],
    },
    allowedClasses: { figure: ["image", "table", "image-style-side"] },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    transformTags: {
      a: sanitizeHtml.simpleTransform(
        "a",
        { rel: "noopener noreferrer" },
        true,
      ),
    },
  });
}

const hasContent = (html) =>
  /<img\b/i.test(html) ||
  sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).trim().length >
    0;

const clean = (value, max) =>
  String(value ?? "")
    .trim()
    .slice(0, max);

// Validates the blog form. `packageIds` is the list of valid trip ids (may be empty).
export function parseBlogForm(form, packageIds = []) {
  const errors = {};
  const values = {
    title: clean(form.title, 200),
    slug: clean(form.slug, 80).toLowerCase(),
    summary: clean(form.summary, 300),
    packageId: clean(form.packageId, 60),
    status: clean(form.status, 20),
    featuredImage: clean(form.featuredImage, 500),
    featuredImageAlt: clean(form.featuredImageAlt, 200),
    content: sanitizeContent(form.content),
    seoTitle: clean(form.seoTitle, 120),
    seoDescription: clean(form.seoDescription, 300),
    noindex: form.noindex === "on",
  };

  if (values.title.length < 3)
    errors.title = "Please enter a title (at least 3 characters).";
  if (!values.slug) values.slug = slugify(values.title);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(values.slug))
    errors.slug = "Use lowercase letters, numbers and single hyphens only.";
  if (values.summary.length < 10)
    errors.summary =
      "Please enter a short summary (at least 10 characters). It is also used as the page description.";
  if (!STATUSES.includes(values.status)) errors.status = "Choose a status.";
  if (
    values.packageId &&
    packageIds.length &&
    !packageIds.includes(values.packageId)
  )
    errors.packageId = "Choose a destination from the list.";
  if (
    values.featuredImage &&
    !/^(https:\/\/|\/images\/)/.test(values.featuredImage)
  )
    errors.featuredImage = "Use an https:// image URL or upload an image.";
  if (!hasContent(values.content))
    errors.content = "Please write the blog content.";

  return { values, errors };
}

const slugTaken = { slug: "This slug is already used by another blog." };

export async function createBlog(repos, form, packageIds) {
  const { values, errors } = parseBlogForm(form, packageIds);
  if (Object.keys(errors).length) return { values, errors };
  if (await repos.blogs.findBySlug(values.slug))
    return { values, errors: slugTaken };
  const now = new Date().toISOString();
  try {
    const blog = await repos.blogs.create({
      id: randomUUID(),
      ...values,
      createdAt: now,
      updatedAt: now,
    });
    return { blog };
  } catch (error) {
    if (error.code === "DUPLICATE") return { values, errors: slugTaken };
    throw error;
  }
}

export async function updateBlog(repos, id, form, packageIds) {
  const existing = await repos.blogs.findById(id);
  if (!existing) return { notFound: true };
  const { values, errors } = parseBlogForm(
    { ...form, slug: clean(form.slug, 80) || existing.slug },
    packageIds,
  );
  if (Object.keys(errors).length) return { values, errors };
  const owner = await repos.blogs.findBySlug(values.slug);
  if (owner && owner.id !== id) return { values, errors: slugTaken };
  try {
    const blog = await repos.blogs.update(id, {
      ...values,
      updatedAt: new Date().toISOString(),
    });
    return blog ? { blog } : { notFound: true };
  } catch (error) {
    if (error.code === "DUPLICATE") return { values, errors: slugTaken };
    throw error;
  }
}
