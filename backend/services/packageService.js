// backend/services/packageService.js
import {
  MAX_FEATURED_PACKAGES,
  FEATURED_LIMIT_ERROR,
  countFeaturedPackages,
} from "../../shared/featuredPackages.js";
import { sanitizeContent, slugify, STATUSES } from "./blogService.js";

const clean = (value, max) =>
  String(value ?? "")
    .trim()
    .slice(0, max);
const escapeHtml = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

// Old data stored the description as an array of paragraphs; the editor needs HTML.
export function longDescriptionToHtml(value) {
  if (Array.isArray(value))
    return value
      .filter(Boolean)
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join("");
  return String(value || "");
}

const IMAGE_FIELDS = ["banner", "mobileBanner", "cover", "shareImage"];
const IMAGE_LABELS = {
  banner: "Banner image",
  mobileBanner: "Mobile banner image",
  cover: "Cover image",
  shareImage: "Share image",
};

// Pairs up the repeated "place name" / "place description" form fields.
function parsePlaces(form) {
  const names = [].concat(form.placeName ?? []);
  const descriptions = [].concat(form.placeDescription ?? []);
  return names
    .map((name, i) => ({
      name: clean(name, 100),
      description: clean(descriptions[i], 300),
    }))
    .filter((place) => place.name)
    .slice(0, 20);
}

export function parsePackageForm(form, { defaultSortOrder = 1 } = {}) {
  const errors = {};
  const sortOrderText = clean(form.sortOrder, 6);
  const values = {
    name: clean(form.name, 120),
    slug: clean(form.slug, 80).toLowerCase(),
    title: clean(form.title, 150),
    category: clean(form.category, 60),
    description: clean(form.description, 400),
    region: clean(form.region, 60),
    departure: clean(form.departure, 60),
    duration: clean(form.duration, 60),
    price: clean(form.price, 60),
    status: clean(form.status, 20),
    featured: form.featured === "on",
    sortOrder: sortOrderText === "" ? defaultSortOrder : Number(sortOrderText),
    imageAlt: clean(form.imageAlt, 200),
    seoTitle: clean(form.seoTitle, 120),
    seoDescription: clean(form.seoDescription, 300),
    noindex: form.noindex === "on",
    itinerary: clean(form.itinerary, 20000),
    inclusions: clean(form.inclusions, 10000),
    exclusions: clean(form.exclusions, 10000),
    travelNotes: clean(form.travelNotes, 10000),
    longDescription: sanitizeContent(form.longDescription),
    nearbyPlaces: parsePlaces(form),
  };
  for (const field of IMAGE_FIELDS) values[field] = clean(form[field], 500);

  if (values.name.length < 2) errors.name = "Please enter the package name.";
  if (!values.slug) values.slug = slugify(values.name);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(values.slug))
    errors.slug = "Use lowercase letters, numbers and single hyphens only.";
  if (!values.category)
    errors.category =
      "Please enter a category, for example Trekking or Pilgrimage.";
  if (values.description.length < 10)
    errors.description =
      "Please enter a short description (at least 10 characters).";
  if (!STATUSES.includes(values.status)) errors.status = "Choose a status.";
  if (
    !Number.isInteger(values.sortOrder) ||
    values.sortOrder < 0 ||
    values.sortOrder > 9999
  )
    errors.sortOrder = "Enter a whole number between 0 and 9999.";
  for (const field of IMAGE_FIELDS) {
    if (values[field] && !/^(https:\/\/|\/images\/)/.test(values[field]))
      errors[field] =
        `${IMAGE_LABELS[field]}: use an https:// image URL or upload an image.`;
  }
  return { values, errors };
}

// New packages follow the existing "trip-N" numbering.
export function nextPackageId(all) {
  const max = all.reduce((highest, p) => {
    const match = /^trip-(\d+)$/.exec(p.id);
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0);
  return `trip-${max + 1}`;
}

const slugTaken = { slug: "This slug is already used by another package." };

// The deployment uses a single Node publishing process. Serialize selection
// changes so two simultaneous admin saves cannot claim the final slot.
let packageWriteQueue = Promise.resolve();
function withPackageWrite(operation) {
  const next = packageWriteQueue.then(operation);
  packageWriteQueue = next.catch(() => {});
  return next;
}

export function createPackage(repos, form) {
  return withPackageWrite(() => createPackageUnlocked(repos, form));
}
async function createPackageUnlocked(repos, form) {
  const all = await repos.packages.findAll();
  const defaultSortOrder =
    all.reduce((m, p) => Math.max(m, p.sortOrder || 0), 0) + 1;
  const { values, errors } = parsePackageForm(form, { defaultSortOrder });
  if (values.featured && countFeaturedPackages(all) >= MAX_FEATURED_PACKAGES)
    errors.featured = FEATURED_LIMIT_ERROR;
  if (Object.keys(errors).length) return { values, errors };
  if (all.some((p) => p.slug === values.slug))
    return { values, errors: slugTaken };
  const now = new Date().toISOString();
  try {
    const pkg = await repos.packages.create({
      id: nextPackageId(all),
      ...values,
      createdAt: now,
      updatedAt: now,
    });
    return { pkg };
  } catch (error) {
    if (error.code === "DUPLICATE") return { values, errors: slugTaken };
    throw error;
  }
}

export function updatePackage(repos, id, form) {
  return withPackageWrite(() => updatePackageUnlocked(repos, id, form));
}
async function updatePackageUnlocked(repos, id, form) {
  const all = await repos.packages.findAll();
  const existing = all.find((pkg) => pkg.id === id);
  if (!existing) return { notFound: true };
  const { values, errors } = parsePackageForm({
    ...form,
    slug: clean(form.slug, 80) || existing.slug,
  });
  if (
    values.featured &&
    !existing.featured &&
    countFeaturedPackages(all, id) >= MAX_FEATURED_PACKAGES
  )
    errors.featured = FEATURED_LIMIT_ERROR;
  if (Object.keys(errors).length) return { values, errors };
  const owner = await repos.packages.findBySlug(values.slug);
  if (owner && owner.id !== id) return { values, errors: slugTaken };
  try {
    const pkg = await repos.packages.update(id, {
      ...values,
      updatedAt: new Date().toISOString(),
    });
    return pkg ? { pkg } : { notFound: true };
  } catch (error) {
    if (error.code === "DUPLICATE") return { values, errors: slugTaken };
    throw error;
  }
}

export async function deletePackage(repos, id) {
  const [blogs, gallery, itineraries] = await Promise.all([
    repos.blogs.findAll(),
    repos.content.listCollection("gallery"),
    repos.content.listCollection("itineraries"),
  ]);
  const used = [
    [blogs.filter((b) => b.packageId === id).length, "blog(s)"],
    [gallery.filter((g) => g.packageId === id).length, "gallery photo(s)"],
    [itineraries.filter((i) => i.packageId === id).length, "itinerary plan(s)"],
  ].filter(([count]) => count > 0);
  if (used.length) {
    return {
      blocked:
        "This package is still used by " +
        used.map(([count, label]) => `${count} ${label}`).join(", ") +
        ". Change those first, or set the package to Draft instead of deleting it.",
    };
  }
  return { deleted: await repos.packages.delete(id) };
}
