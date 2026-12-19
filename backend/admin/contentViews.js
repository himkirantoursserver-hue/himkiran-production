import { adminScripts } from "./assetBundle.js";
import { sanitizeContent, slugify } from "../services/blogService.js";
import { randomUUID } from "node:crypto";
import { esc, layout } from "./views.js";
const PAGE_FIELDS = {
  homepage: {
    title: "SEO title",
    description: "SEO description",
    indexTitle: "Index heading",
    packagesTitle: "Packages heading",
    introTitle: "Introduction heading",
    introText: "Introduction",
    introPhotoId: "Introduction image package ID",
    galleryTitle: "Gallery heading",
    journalTitle: "Blog heading",
    faqTitle: "FAQ heading",
    enquiryTitle: "Enquiry heading",
  },
  destinationsPage: {
    title: "SEO title",
    description: "SEO description",
    listingTitle: "Listing heading",
    heroTitle: "Hero heading",
    heroDescription: "Hero description",
    "why.title": "Why choose us heading",
    "why.imagePackageId": "Image package ID",
    "why.points": "Why choose us points (title | description per line)",
  },
  settings: {
    brand: "Business name",
    phone: "Phone",
    whatsapp: "WhatsApp with country code",
    email: "Email",
    address: "Office address",
    logo: "Logo URL",
    defaultShareImage: "Default social image URL",
    gtm: "Google Tag Manager ID",
    socials: "Social links (label | HTTPS URL per line)",
  },
};
const labels = {
  homepage: "Homepage",
  destinationsPage: "Destinations page",
  settings: "Business and website settings",
  gallery: "Gallery",
  faqs: "FAQs",
  enquiries: "Enquiries",
  pages: "Website pages",
};
const csrfField = (csrf) =>
  '<input type="hidden" name="_csrf" value="' + esc(csrf) + '">';
const input = (name, label, value) =>
  "<label>" +
  esc(label) +
  '<textarea name="' +
  esc(name) +
  '" rows="2" maxlength="10000">' +
  esc(value) +
  "</textarea></label>";
const text = (v, max = 10000) =>
  String(v ?? "")
    .trim()
    .slice(0, max);
const get = (obj, key) => key.split(".").reduce((o, k) => o?.[k], obj);
const set = (obj, key, value) => {
  const [a, b] = key.split(".");
  if (b) (obj[a] ||= {})[b] = value;
  else obj[a] = value;
};
const pairs = (v, a, b) =>
  text(v)
    .split("\n")
    .filter(Boolean)
    .map((row) => {
      const [first, ...rest] = row.split("|");
      return { [a]: first.trim(), [b]: rest.join("|").trim() };
    });
const image = (v) => !v || /^(https:\/\/[^\s]+|\/images\/[\w./-]+)$/.test(v);
export const contentExists = (name) => Object.hasOwn(labels, name);
export async function contentView(repos, name, base, message = "") {
  let body = "<h1>" + esc(labels[name]) + "</h1>";
  if (PAGE_FIELDS[name]) {
    const doc = (await repos.content.getDocument(name)) || {};
    body += '<form method="post" class="panel form">' + csrfField(base.csrf);
    for (const [key, label] of Object.entries(PAGE_FIELDS[name])) {
      let value = get(doc, key);
      if (key === "socials")
        value = (value || [])
          .map((x) => (x.name || x.label) + " | " + x.url)
          .join("\n");
      if (key === "why.points")
        value = (value || []).map((x) => x.title + " | " + x.text).join("\n");
      body += input(key, label, value);
    }
    body += '<button class="btn">Save changes</button></form>';
  } else if (name === "enquiries") {
    const rows = (await repos.content.listCollection(name)).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    body +=
      rows
        .map(
          (e) =>
            '<form class="panel form" method="post">' +
            csrfField(base.csrf) +
            '<input type="hidden" name="id" value="' +
            esc(e.id) +
            '"><strong>' +
            esc(e.name) +
            " — " +
            esc(e.packageName) +
            "</strong><p>" +
            esc(
              [e.createdAt, e.phone, e.email, e.travelDate, e.size]
                .filter(Boolean)
                .join(" · "),
            ) +
            '</p><label>Status<select name="status">' +
            ["new", "contacted", "closed"]
              .map(
                (s) =>
                  "<option" +
                  (e.status === s ? " selected" : "") +
                  ">" +
                  s +
                  "</option>",
              )
              .join("") +
            '</select></label><button class="btn">Update status</button></form>',
        )
        .join("") || "<p>No enquiries yet.</p>";
  } else {
    const rows = await repos.content.listCollection(name);
    const packages = await repos.packages.findAll();
    for (const row of [...rows, {}]) {
      const key = name === "faqs" ? row.question : row.id;
      body +=
        '<form method="post" class="panel form" data-csrf="' +
        esc(base.csrf) +
        '">' +
        csrfField(base.csrf) +
        '<input type="hidden" name="key" value="' +
        esc(key) +
        '"><h2>' +
        (key ? "Edit" : "Add") +
        "</h2>";
      if (name === "pages") {
        body +=
          input("title", "Page title", row.title) +
          input("slug", "URL slug", row.slug) +
          input("summary", "Summary", row.summary) +
          input("content", "Page content (HTML supported)", row.content) +
          input("seoTitle", "SEO title", row.seoTitle) +
          input("seoDescription", "SEO description", row.seoDescription);
        body +=
          '<label>Status<select name="status"><option value="draft"' +
          (row.status === "draft" ? " selected" : "") +
          '>Draft</option><option value="published"' +
          (row.status !== "draft" ? " selected" : "") +
          '>Published</option></select></label><label class="check"><input type="checkbox" name="noindex"' +
          (row.noindex ? " checked" : "") +
          '> Exclude from indexing</label><label class="check"><input type="checkbox" name="showInFooter"' +
          (row.showInFooter ? " checked" : "") +
          "> Link in website footer</label>";
      } else if (name === "faqs")
        body +=
          input("question", "Question", row.question) +
          input("answer", "Answer", row.answer);
      else {
        const fieldId = "image-" + (row.id || "new");
        body +=
          '<label>Destination<select name="packageId"><option value="">General photo</option>' +
          packages
            .map(
              (p) =>
                '<option value="' +
                esc(p.id) +
                '"' +
                (row.packageId === p.id ? " selected" : "") +
                ">" +
                esc(p.name) +
                "</option>",
            )
            .join("") +
          "</select></label>";
        body +=
          input("caption", "Caption", row.caption) +
          input("alt", "Image ALT text", row.alt) +
          '<label>Image URL<input id="' +
          esc(fieldId) +
          '" name="image" value="' +
          esc(row.image) +
          '"><span class="upload-row"><input type="file" data-upload-for="' +
          esc(fieldId) +
          '" data-folder="gallery" accept="image/jpeg,image/png,image/webp,image/gif"><small data-upload-status></small></span></label>';
      }
      body +=
        (name === "pages"
          ? '<button type="submit" class="btn btn-publish" name="action" value="save" data-status-submit>' +
            (row.status === "draft" ? "Save as draft" : "Save &amp; publish") +
            "</button>"
          : '<button class="btn" name="action" value="save">Save</button>') +
        (name === "pages" && key
          ? '<button type="submit" class="btn btn-light" name="action" value="' +
            (row.status === "published" ? "unpublish" : "publish") +
            '">' +
            (row.status === "published"
              ? "Unpublish saved page"
              : "Publish saved page") +
            "</button>"
          : "") +
        (key
          ? '<button class="btn btn-danger" name="action" value="delete">Delete</button>'
          : "") +
        "</form>";
    }
  }
  return layout({
    ...base,
    title: labels[name],
    active: name,
    flash: message,
    body,
    scripts:
      name === "gallery"
        ? adminScripts("editor-common.js", "content-form.js")
        : "",
  });
}
export async function saveContent(repos, name, form) {
  if (PAGE_FIELDS[name]) {
    const doc = await repos.content.getDocument(name);
    if (!doc) throw new Error("Seed website content first.");
    for (const key of Object.keys(PAGE_FIELDS[name])) {
      let value = text(form[key]);
      if (key === "socials") {
        value = pairs(value, "name", "url");
        if (value.some((x) => !x.name || !/^https:\/\/[^\s]+$/.test(x.url)))
          throw new Error("Use a label and HTTPS URL for social links.");
      }
      if (key === "why.points") value = pairs(value, "title", "text");
      if (["logo", "defaultShareImage"].includes(key) && !image(value))
        throw new Error("Invalid image URL.");
      if (["title", "brand"].includes(key) && !value)
        throw new Error("Title or business name is required.");
      if (
        ["phone", "whatsapp"].includes(key) &&
        value &&
        !/^\+?[\d\s()-]{7,20}$/.test(value)
      )
        throw new Error("Invalid phone number.");
      if (key === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
        throw new Error("Invalid email.");
      if (key === "gtm" && value && !/^GTM-[A-Z0-9]+$/.test(value))
        throw new Error("Invalid GTM ID.");
      set(doc, key, value);
    }
    await repos.content.saveDocument(name, doc, { overwrite: true });
    return;
  }
  const rows = await repos.content.listCollection(name);
  if (name === "enquiries") {
    const row = rows.find((e) => e.id === form.id);
    if (!row || !["new", "contacted", "closed"].includes(form.status))
      throw new Error("Invalid enquiry or status.");
    await repos.content.saveCollection(
      name,
      [{ ...row, status: form.status }],
      { overwrite: true },
    );
    return;
  }
  const keyField = name === "faqs" ? "question" : "id";
  const key = text(form.key);
  if (key && !rows.some((r) => r[keyField] === key))
    throw new Error("Record does not exist.");
  if (form.action === "delete") {
    if (!key) throw new Error("No record to delete.");
    await repos.content.deleteItem(name, key);
    return;
  }
  if (name === "pages" && ["publish", "unpublish"].includes(form.action)) {
    const existing = rows.find((r) => r.id === key);
    if (!existing) throw new Error("Page does not exist.");
    const next = rows.map((r) =>
      r.id === key
        ? {
            ...r,
            status: form.action === "publish" ? "published" : "draft",
            updatedAt: new Date().toISOString(),
          }
        : r,
    );
    await repos.content.saveCollection(name, next, {
      keyField,
      overwrite: true,
    });
    return;
  }
  let row;
  if (name === "pages") {
    const existing = rows.find((r) => r.id === key);
    const title = text(form.title, 200),
      slug = text(form.slug, 80) || slugify(title);
    if (!title || !/^([a-z0-9]+-)*[a-z0-9]+$/.test(slug))
      throw new Error("A title and valid lowercase slug are required.");
    if (rows.some((r) => r.slug === slug && r.id !== key))
      throw new Error("Duplicate page slug.");
    const summary = text(form.summary, 300),
      content = sanitizeContent(form.content);
    if (!summary || !content || !["draft", "published"].includes(form.status))
      throw new Error("Summary, content and status are required.");
    row = {
      id: key || randomUUID(),
      title,
      slug,
      summary,
      content,
      status: form.status,
      noindex: form.noindex === "on",
      showInFooter: form.showInFooter === "on",
      seoTitle: text(form.seoTitle, 120),
      seoDescription: text(form.seoDescription, 300),
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } else if (name === "faqs") {
    row = {
      question: text(form.question, 500),
      answer: text(form.answer, 5000),
    };
    if (!row.question || !row.answer)
      throw new Error("Question and answer are required.");
    if (rows.some((r) => r.question === row.question && r.question !== key))
      throw new Error("Duplicate FAQ question.");
  } else {
    row = {
      id: key || randomUUID(),
      packageId: text(form.packageId, 80),
      caption: text(form.caption, 300),
      alt: text(form.alt, 300),
      image: text(form.image, 500),
    };
    if (!row.caption || !row.alt || !row.image || !image(row.image))
      throw new Error("Caption, image and ALT text are required.");
    if (row.packageId && !(await repos.packages.findById(row.packageId)))
      throw new Error("Invalid destination.");
  }
  // Keep existing order, including after editing a question.
  const next = rows.map((r) => (r[keyField] === key ? row : r));
  if (!key) next.push(row);
  await repos.content.saveCollection(name, next, { keyField, overwrite: true });
  if (key && key !== row[keyField]) await repos.content.deleteItem(name, key);
}
