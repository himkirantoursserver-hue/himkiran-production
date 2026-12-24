import { esc } from "./views.js";

export const galleryRoute = "/admin/content/gallery";
export const galleryFilter = (packages, query) => {
  const id = query?.get("package") || "";
  return packages.some((p) => p.id === id) ? id : "";
};
export const galleryListUrl = (id) => galleryRoute + (id ? "?package=" + encodeURIComponent(id) : "");
const options = (packages, id, emptyLabel) => '<option value="">' + emptyLabel + '</option>' +
  packages.map(p => '<option value="' + esc(p.id) + '"' + (p.id === id ? " selected" : "") + '>' + esc(p.name) + '</option>').join("");
export function galleryFilterView(packages, id, rows) {
  const current = rows.filter((r) => r.packageId === id);
  const summary = id ? '<span class="muted">' + current.filter(r => r.image).length + ' uploaded · ' + current.filter(r => !r.image).length + ' empty slots</span>' : "";
  return '<form class="gallery-filter" method="get" action="' + galleryRoute + '"><label>Filter by package<select name="package">' +
    options(packages, id, "All packages") + '</select></label><button class="btn btn-light" type="submit">Filter</button>' +
    (id ? '<a href="' + galleryRoute + '">Clear</a>' : '') + summary + '</form>';
}
export function galleryBulkView(packages, rows, base, id) {
  const slots = rows.filter(r => !r.image && r.packageId).map(r => ({
    id: r.id, packageId: r.packageId, caption: r.caption || "", alt: r.alt || "",
  }));
  return `<div class="page-head"><h1>Add Gallery Images</h1><a class="btn btn-light" href="${esc(galleryListUrl(id))}">Back to Gallery</a></div>
<form id="gallery-bulk" class="panel form" data-csrf="${esc(base.csrf)}" data-slots="${esc(JSON.stringify(slots))}">
  <label>Package<select id="gallery-package" required>${options(packages, id, "Select a package")}</select></label>
  <div class="gallery-drop" id="gallery-drop">
    <strong>Select or drag and drop images</strong>
    <small class="muted">Up to 20 images per batch · JPG, PNG, WebP, GIF · 5 MB each</small>
    <label class="btn btn-light gallery-file-label">Browse images<input id="gallery-files" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif"></label>
  </div>
  <p id="gallery-notice" role="status" aria-live="polite" class="muted">Select a package, then choose images. Confirm the slot and text for each image before saving.</p>
  <div id="gallery-batch-list" class="gallery-batch-list"></div>
  <div class="form-actions"><button type="submit" class="btn btn-publish" id="gallery-save" disabled>Save All Images</button></div>
</form>`;
}
