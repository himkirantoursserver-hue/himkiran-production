import {
  SOCIAL_PLATFORMS,
  configuredSocials,
  updateSocials,
} from "../../shared/socialLinks.js";
import {
  isSectionPage,
  sectionCards,
  saveSection,
} from "./sectionManagement.js";
import { enquiryTable, saveEnquiry } from "./enquiryManagement.js";
import { adminScripts } from "./assetBundle.js";
import { sanitizeContent, slugify } from "../services/blogService.js";
import { randomUUID } from "node:crypto";
import { esc, layout } from "./views.js";
import { adminPage, adminPager, withPage } from "./pagination.js";
import { galleryBulkView, galleryFilter, galleryFilterView, galleryListUrl } from "./galleryViews.js";
const PAGE_FIELDS = {
  settings: {
    brand: "Business name",
    phone: "Phone",
    whatsapp: "WhatsApp with country code",
    email: "Email",
    address: "Office address",
    logo: "Logo URL",
    defaultShareImage: "Default social image URL",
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
const image = (v) => !v || /^(https:\/\/[^\s]+|\/images\/[\w./-]+)$/.test(v);
export const contentExists = (name) => name !== "pages" && Object.hasOwn(labels, name);
export async function contentView(repos, name, base, message = "") {
  let body = "<h1>" + esc(labels[name]) + "</h1>";
  if (isSectionPage(name)) {
    body += await sectionCards(repos, name, base);
  } else if (PAGE_FIELDS[name]) {
    const doc = (await repos.content.getDocument(name)) || {};
    body +=
      '<form method="post" class="panel form" data-csrf="' +
      esc(base.csrf) +
      '">' +
      csrfField(base.csrf);
    for (const [key, label] of Object.entries(PAGE_FIELDS[name])) {
      const value = get(doc, key);
      if (name === "settings" && ["logo", "defaultShareImage"].includes(key)) {
        body +=
          "<label>" +
          esc(label) +
          '<input type="text" name="' +
          key +
          '" id="' +
          key +
          '" value="' +
          esc(value) +
          '"><span class="upload-row"><input type="file" data-upload-for="' +
          key +
          '" data-folder="settings" accept="image/jpeg,image/png,image/webp,image/gif"><small data-upload-status></small></span></label>';
      } else body += input(key, label, value);
    }
    const socials = configuredSocials(doc.socials);
    body +=
      '<label>Google Tag Manager ID<input type="text" value="' +
      esc(doc.gtm) +
      '" readonly disabled aria-describedby="gtm-protection"><small id="gtm-protection" class="muted">Tracking is protected and can only be changed by the developer.</small></label>';
    body +=
      '<fieldset class="panel"><legend>Social media links</legend><div class="grid2">' +
      SOCIAL_PLATFORMS.map(
        (platform) =>
          "<label>" +
          esc(platform.name) +
          '<input type="url" name="social_' +
          platform.id +
          '" maxlength="2048" value="' +
          esc(socials.find((s) => s.id === platform.id)?.url || "") +
          '" placeholder="' +
          esc(platform.placeholder) +
          '"></label>',
      ).join("") +
      '</div><small class="muted">Leave a field empty to hide its icon on the website.</small></fieldset>';
    body += '<button class="btn">Save changes</button></form>';
  } else if (name === "enquiries") {
    body += enquiryTable(
      await repos.content.listCollection(name),
      base,
      base.query,
    );
  } else {
    const rows = await repos.content.listCollection(name);
    const packages = await repos.packages.findAll();
    const compact = name === "gallery" || name === "faqs";
    const route = "/admin/content/" + name;
    const packageFilter = name === "gallery" ? galleryFilter(packages, base.query) : "";
    const routeWithFilter = name === "gallery" ? galleryListUrl(packageFilter) : route;
    const queryJoin = routeWithFilter.includes("?") ? "&" : "?";
    const editKey = base.query?.get("edit");
    const adding = base.query?.get("add") === "1";
    const selected = rows.find(
      (row) => (name === "faqs" ? row.question : row.id) === editKey,
    );
    const paging = adminPage(packageFilter ? rows.filter(r => r.packageId === packageFilter) : rows, base.query);
    const listUrl = withPage(routeWithFilter, paging.page);
    if (name === "gallery" && base.query?.get("bulk") === "1") {
      body = galleryBulkView(packages, rows, base, packageFilter);
    } else if (compact && !adding && !selected) {
      body =
        '<div class="page-head"><h1>' +
        esc(labels[name]) +
        '</h1><a class="btn" href="' +
        esc(routeWithFilter + queryJoin + (name === "gallery" ? "bulk=1" : "add=1")) +
        '">+ Add ' +
        (name === "gallery" ? "Gallery Images" : "FAQ") +
        "</a></div>";
      if (name === "gallery") body += galleryFilterView(packages, packageFilter, rows);
      const headings =
        name === "gallery"
          ? ["Thumbnail", "Destination", "Caption", "ALT Text", "Actions"]
          : ["S.No.", "Question", "Answer", "Actions"];
      body +=
        '<div class="table-wrap"><table class="collection-table"><thead><tr>' +
        headings.map((h) => '<th scope="col">' + h + "</th>").join("") +
        "</tr></thead><tbody>";
      body +=
        paging.items
          .map((row, localIndex) => {
            const index = paging.start - 1 + localIndex;
            const key = name === "faqs" ? row.question : row.id;
            const actions =
              '<a class="btn btn-small btn-light" href="' +
              esc(withPage(routeWithFilter + queryJoin + "edit=" + encodeURIComponent(key), paging.page)) +
              '">Edit</a> ' +
              '<form method="post" action="' +
              esc(listUrl) +
              '" data-confirm="Delete this record?">' +
              csrfField(base.csrf) +
              '<input type="hidden" name="key" value="' +
              esc(key) +
              '"><button class="btn btn-danger btn-small" name="action" value="delete">Delete</button></form>';
            const order =
              name === "faqs"
                ? '<form method="post" action="' +
                  esc(listUrl) +
                  '">' +
                  csrfField(base.csrf) +
                  '<input type="hidden" name="key" value="' +
                  esc(key) +
                  '">' +
                  (index > 0
                    ? '<button class="btn btn-small btn-light" name="action" value="up" aria-label="Move FAQ up">↑</button>'
                    : "") +
                  (index < rows.length - 1
                    ? '<button class="btn btn-small btn-light" name="action" value="down" aria-label="Move FAQ down">↓</button>'
                    : "") +
                  "</form>"
                : "";
            if (name === "faqs")
              return (
                "<tr><td>" +
                (index + 1) +
                "</td><td>" +
                esc(row.question) +
                '</td><td class="answer">' +
                esc(row.answer) +
                '</td><td class="actions">' +
                actions +
                order +
                "</td></tr>"
              );
            const thumb =
              row.image && image(row.image)
                ? '<a href="' +
                  esc(row.image) +
                  '" target="_blank" rel="noopener noreferrer"><img class="gallery-thumb" loading="lazy" src="' +
                  esc(row.image) +
                  '" alt="' +
                  esc(row.alt || row.caption) +
                  '"></a>'
                : "—";
            const destination =
              packages.find((p) => p.id === row.packageId)?.name ||
              (row.packageId ? "Destination unavailable" : "General photo");
            return (
              "<tr><td>" +
              thumb +
              "</td><td>" +
              esc(destination) +
              "</td><td>" +
              esc(row.caption) +
              "</td><td>" +
              esc(row.alt) +
              '</td><td class="actions">' +
              actions +
              "</td></tr>"
            );
          })
          .join("") ||
        '<tr><td colspan="' + headings.length + '">No records yet.</td></tr>';
      body += "</tbody></table></div>" + adminPager(paging, route, packageFilter ? { package: packageFilter } : {});
    } else
      for (const row of compact ? [adding ? {} : selected] : [...rows, {}]) {
        const key = name === "faqs" ? row.question : row.id;
        if (compact)
          body += '<p><a href="' + esc(listUrl) + '">← Back to list</a></p>';
        body +=
          '<form method="post"' + (compact ? ' action="' + esc(withPage(routeWithFilter + queryJoin + (adding ? "add=1" : "edit=" + encodeURIComponent(key)), paging.page)) + '"' : "") + ' class="panel form" data-csrf="' +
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
            '<label>Page content<textarea data-rich-editor id="page-content-' +
            esc(row.id || "new") +
            '" name="content" rows="10" maxlength="10000">' +
            esc(row.content) +
            "</textarea></label>" +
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
              (row.status === "draft"
                ? "Save as draft"
                : "Save &amp; publish") +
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
          (key && !compact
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
      name === "gallery" && base.query?.get("bulk") === "1"
        ? adminScripts("editor-common.js", "gallery-bulk.js")
        : name === "pages"
        ? adminScripts("ckeditor.js", "editor-common.js", "content-form.js")
        : ["gallery", "settings", "homepage", "destinationsPage"].includes(name)
          ? adminScripts("editor-common.js", "content-form.js")
          : "",
  });
}
export async function saveContent(repos, name, form, user) {
  if (name === "enquiries") return saveEnquiry(repos, form, user);
  if (isSectionPage(name)) return saveSection(repos, name, form);
  if (PAGE_FIELDS[name]) {
    const doc = await repos.content.getDocument(name);
    if (!doc) throw new Error("Seed website content first.");
    for (const key of Object.keys(PAGE_FIELDS[name])) {
      if (!Object.hasOwn(form, key)) continue;
      if (typeof form[key] !== "string")
        throw new Error("Invalid settings field.");
      const value = text(form[key]);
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
      set(doc, key, value);
    }
    // Only allowlisted fields are saved; any submitted gtm or raw socials is ignored.
    doc.socials = updateSocials(doc.socials, form);
    await repos.content.saveDocument(name, doc, { overwrite: true });
    return;
  }
  const rows = await repos.content.listCollection(name);
  const keyField = name === "faqs" ? "question" : "id";
  const key = text(form.key);
  if (key && !rows.some((r) => r[keyField] === key))
    throw new Error("Record does not exist.");
  if (name === "faqs" && ["up", "down"].includes(form.action)) {
    const index = rows.findIndex((row) => row.question === key);
    const nextIndex = index + (form.action === "up" ? -1 : 1);
    if (index < 0 || nextIndex < 0 || nextIndex >= rows.length)
      throw new Error("Invalid FAQ order.");
    [rows[index], rows[nextIndex]] = [rows[nextIndex], rows[index]];
    await repos.content.saveCollection(name, rows, {
      keyField,
      overwrite: true,
    });
    return;
  }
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
      slug = text(form.slug, 80) || existing?.slug || slugify(title);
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
  if (name === "gallery") {
    if (!(await repos.content.writeGalleryItem(row, key ? "edit" : "new")))
      throw new Error("Gallery record changed. Reload and try again.");
    return;
  }
  // Keep existing order, including after editing a question.
  const next = rows.map((r) => (r[keyField] === key ? row : r));
  if (!key) next.push(row);
  await repos.content.saveCollection(name, next, { keyField, overwrite: true });
  if (key && key !== row[keyField]) await repos.content.deleteItem(name, key);
}
