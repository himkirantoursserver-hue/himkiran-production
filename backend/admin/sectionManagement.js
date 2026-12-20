import { esc } from "./views.js";
import { actionIcon } from "./actionIcons.js";

const definitions = {
  homepage: [
    [
      "seo",
      "SEO Settings",
      [
        ["title", "SEO title"],
        ["description", "SEO description"],
      ],
    ],
    [
      "packages",
      "Tour Packages",
      [
        ["packagesLabel", "Small heading", "The route collection"],
        ["packagesTitle", "Main heading"],
      ],
    ],
    [
      "intro",
      "Introduction",
      [
        ["introLabel", "Small heading", "Himkiran Expeditions"],
        ["introTitle", "Heading"],
        ["introText", "Description"],
      ],
      "intro",
    ],
    ["gallery", "Gallery", [["galleryTitle", "Heading"]]],
    ["blogs", "Blogs", [["journalTitle", "Heading", "Before you go"]]],
    ["faq", "FAQs", [["faqTitle", "Heading"]]],
    [
      "enquiry",
      "Enquiry",
      [
        ["enquiryLabel", "Small heading", "Trip enquiries"],
        ["enquiryTitle", "Heading"],
        [
          "enquiryDescription",
          "Description",
          "Choose your destination and tell us which number to call.",
        ],
      ],
    ],
  ],
  destinationsPage: [
    [
      "seo",
      "SEO Settings",
      [
        ["title", "SEO title"],
        ["description", "SEO description"],
      ],
    ],
    ["listing", "Destination Listing", [["listingTitle", "Heading"]]],
    ["why", "Why Choose Us", [["why.title", "Heading"]], "why"],
  ],
};
export const isSectionPage = (name) => Object.hasOwn(definitions, name);
const get = (doc, key) => key.split(".").reduce((o, k) => o?.[k], doc);
const set = (doc, key, value) => {
  const [a, b] = key.split(".");
  if (b) (doc[a] ||= {})[b] = value;
  else doc[a] = value;
};
const clean = (v, max = 10000) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
const validImage = (v) => /^(https:\/\/[^\s]+|\/images\/[\w./-]+)$/.test(v);
const imageKeys = {
  intro: ["introPhotoId", "introImage", "introImageAlt"],
  why: ["why.imagePackageId", "why.image", "why.imageAlt"],
};
const previewUrl = (url) =>
  url?.startsWith("/images/") && process.env.IMAGEKIT_URL_ENDPOINT
    ? process.env.IMAGEKIT_URL_ENDPOINT.replace(/\/+$/, "") + url
    : url;
function preview(url, alt) {
  return url && validImage(url)
    ? '<img class="section-thumb" src="' +
        esc(previewUrl(url)) +
        '" alt="' +
        esc(alt) +
        '">'
    : "";
}
const field = (key, label, value) =>
  "<label>" +
  esc(label) +
  '<textarea name="' +
  esc(key) +
  '" rows="' +
  (/description|text/i.test(key) ? 4 : 2) +
  '" maxlength="10000">' +
  esc(value) +
  "</textarea></label>";
function imageEditor(doc, packages, kind) {
  const [pkgKey, urlKey, altKey] = imageKeys[kind];
  const selected = get(doc, pkgKey) || "";
  const url = get(doc, urlKey) || "";
  const pkg = packages.find((p) => p.id === selected);
  const custom = Boolean(url);
  return (
    "<fieldset data-section-image><legend>Section image</legend>" +
    '<label>Image source<select name="imageSource" data-image-source><option value="package"' +
    (!custom ? " selected" : "") +
    '>Tour package image</option><option value="custom"' +
    (custom ? " selected" : "") +
    ">Custom image (ImageKit)</option></select></label>" +
    '<label data-package-image>Tour package<select name="imagePackage" data-image-package><option value="">No image</option>' +
    packages
      .map(
        (p) =>
          '<option value="' +
          esc(p.id) +
          '" data-preview="' +
          esc(previewUrl(p.cover) || "") +
          '" data-alt="' +
          esc(p.imageAlt || p.name) +
          '"' +
          (selected === p.id ? " selected" : "") +
          ">" +
          esc(p.name) +
          "</option>",
      )
      .join("") +
    (selected && !pkg
      ? '<option selected value="' +
        esc(selected) +
        '">Previously selected package (unavailable)</option>'
      : "") +
    '</select></label><div data-custom-image><label>Image URL<input name="customImage" id="section-image-url" value="' +
    esc(url) +
    '"></label><label>Upload image<span class="upload-row"><input type="file" data-upload-for="section-image-url" data-folder="settings" accept="image/jpeg,image/png,image/webp,image/gif"><small data-upload-status></small></span></label></div>' +
    '<label>Image ALT text<input name="imageAlt" value="' +
    esc(get(doc, altKey) ?? pkg?.imageAlt ?? "") +
    '" maxlength="300"></label>' +
    '<img class="section-thumb" data-section-preview src="' +
    esc(previewUrl(url || pkg?.cover) || "") +
    '" alt="Image preview"' +
    (url || pkg?.cover ? "" : " hidden") +
    "></fieldset>"
  );
}
function pointRow(point = {}) {
  return (
    '<div class="section-point"><label>Title<input name="pointTitle" maxlength="200" value="' +
    esc(point.title) +
    '"></label><label>Description<textarea name="pointText" maxlength="3000" rows="3">' +
    esc(point.text) +
    '</textarea></label><div class="point-actions"><button type="button" class="btn btn-light btn-small" data-point="up" aria-label="Move point up">↑</button><button type="button" class="btn btn-light btn-small" data-point="down" aria-label="Move point down">↓</button><button type="button" class="btn btn-danger btn-small" data-point="remove">Remove</button></div></div>'
  );
}
function pointsEditor(doc) {
  return (
    "<fieldset data-points><legend>Why choose us points</legend><div data-point-list>" +
    (doc.why?.points || []).map(pointRow).join("") +
    "</div><template data-point-template>" +
    pointRow() +
    '</template><button type="button" class="btn btn-light" data-point="add">+ Add point</button></fieldset>'
  );
}
export async function sectionCards(repos, name, base) {
  const doc = (await repos.content.getDocument(name)) || {};
  const packages = (await repos.packages.findAll()).filter(
    (p) => p.status === "published" && p.cover,
  );
  const route = "/admin/content/" + name;
  const edit = base.query?.get("edit");
  return (
    '<div class="section-cards">' +
    definitions[name]
      .map(([id, title, fields, kind]) => {
        const editing = edit === id;
        const heading =
          '<div class="section-card-heading"><h2>' +
          esc(title) +
          "</h2>" +
          (!editing
            ? '<a class="icon-action" title="Edit ' +
              esc(title) +
              '" aria-label="Edit ' +
              esc(title) +
              '" href="' +
              route +
              "?edit=" +
              id +
              '">' +
              actionIcon("edit") +
              "</a>"
            : "") +
          "</div>";
        if (editing)
          return (
            '<section class="panel section-card section-edit">' +
            heading +
            '<form method="post" action="' +
            route +
            "?edit=" +
            id +
            '" class="form" data-csrf="' +
            esc(base.csrf) +
            '"><input type="hidden" name="_csrf" value="' +
            esc(base.csrf) +
            '"><input type="hidden" name="section" value="' +
            id +
            '">' +
            fields
              .map(([key, label, fallback]) =>
                field(key, label, get(doc, key) ?? fallback ?? ""),
              )
              .join("") +
            (kind ? imageEditor(doc, packages, kind) : "") +
            (kind === "why" ? pointsEditor(doc) : "") +
            '<div class="section-form-actions"><button class="btn">Save changes</button><a class="btn btn-light" href="' +
            route +
            '">Cancel</a></div></form></section>'
          );
        let details = fields
          .map(
            ([key, label, fallback]) =>
              "<dt>" +
              esc(label) +
              "</dt><dd>" +
              esc(get(doc, key) ?? fallback ?? "") +
              "</dd>",
          )
          .join("");
        if (kind) {
          const [pkgKey, urlKey, altKey] = imageKeys[kind];
          const pkg = packages.find((p) => p.id === get(doc, pkgKey));
          details +=
            "<dt>Image</dt><dd>" +
            preview(
              get(doc, urlKey) || pkg?.cover,
              get(doc, altKey) ?? pkg?.imageAlt ?? "",
            ) +
            esc(get(doc, urlKey) ? "Custom image" : pkg?.name || "No image") +
            "</dd><dt>Image ALT text</dt><dd>" +
            esc(get(doc, altKey) ?? pkg?.imageAlt ?? "") +
            "</dd>";
        }
        if (kind === "why")
          details +=
            "<dt>Points</dt><dd><ol>" +
            (doc.why?.points || [])
              .map(
                (p) =>
                  "<li><strong>" +
                  esc(p.title) +
                  "</strong><p>" +
                  esc(p.text) +
                  "</p></li>",
              )
              .join("") +
            "</ol></dd>";
        return (
          '<section class="panel section-card">' +
          heading +
          "<dl>" +
          details +
          "</dl></section>"
        );
      })
      .join("") +
    "</div>"
  );
}
let saveQueue = Promise.resolve();
export function saveSection(repos, name, form) {
  const next = saveQueue.then(() => saveSectionUnlocked(repos, name, form));
  saveQueue = next.catch(() => {});
  return next;
}
async function saveSectionUnlocked(repos, name, form) {
  const definition = definitions[name]?.find((d) => d[0] === form.section);
  if (!definition) throw new Error("Invalid website section.");
  const doc = await repos.content.getDocument(name);
  if (!doc) throw new Error("Seed website content first.");
  const [, , fields, kind] = definition;
  for (const [key] of fields) {
    if (typeof form[key] !== "string")
      throw new Error("Missing section field.");
    const value = clean(form[key]);
    if (key === "title" && !value) throw new Error("SEO title is required.");
    set(doc, key, value);
  }
  if (kind) {
    const [pkgKey, urlKey, altKey] = imageKeys[kind];
    const alt = clean(form.imageAlt, 300);
    if (form.imageSource === "custom") {
      const url = clean(form.customImage, 500);
      if (!validImage(url) || !alt)
        throw new Error("A valid image URL and ALT text are required.");
      set(doc, urlKey, url);
      set(doc, pkgKey, "");
    } else if (form.imageSource === "package") {
      const id = clean(form.imagePackage, 80);
      const pkg = id ? await repos.packages.findById(id) : null;
      if (
        id &&
        (!pkg || pkg.status !== "published" || !pkg.cover) &&
        id !== get(doc, pkgKey)
      )
        throw new Error("Choose a published package with an image.");
      set(doc, pkgKey, id);
      set(doc, urlKey, "");
    } else throw new Error("Select an image source.");
    set(doc, altKey, alt);
  }
  if (kind === "why") {
    const titles = [].concat(form.pointTitle ?? []),
      descriptions = [].concat(form.pointText ?? []);
    if (titles.length !== descriptions.length || titles.length > 30)
      throw new Error("Add up to 30 valid points.");
    const points = titles
      .map((title, i) => ({
        title: clean(title, 200),
        text: clean(descriptions[i], 3000),
      }))
      .filter((p) => p.title || p.text);
    if (points.some((p) => !p.title || !p.text))
      throw new Error("Each point needs a title and description.");
    set(doc, "why.points", points);
  }
  await repos.content.saveDocument(name, doc, { overwrite: true });
}
