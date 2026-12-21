import { adminScripts } from "./assetBundle.js";
// backend/admin/packageViews.js
import { esc, layout, publicationAction } from "./views.js";
import { adminPage, adminPager, withPage } from "./pagination.js";

import {
  MAX_FEATURED_PACKAGES,
  FEATURED_LIMIT_ERROR,
  countFeaturedPackages,
} from "../../shared/featuredPackages.js";

const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

export function packagesView({ user, csrf, flash, packages, query, branding }) {
  const featuredCount = countFeaturedPackages(packages);
  const liveFeatured = packages.filter(
    (p) => p.featured && p.status === "published",
  ).length;
  const paging = adminPage(packages, query);
  const rows = paging.items
    .map(
      (p) => `<tr>
  <td>${esc(p.sortOrder)}</td>
  <td><a href="${withPage(`/admin/packages/${esc(p.id)}/edit`, paging.page)}"><strong>${esc(p.name)}</strong></a><br><small class="muted">/tour-packages/${esc(p.slug)}/</small></td>
  <td>${esc(p.category)}</td>
  <td><span class="badge ${p.status === "published" ? "badge-ok" : "badge-draft"}">${esc(p.status)}</span>${p.featured ? ' <span class="badge badge-star">Featured</span>' : ""}</td>
  <td>${esc(new Date(p.updatedAt || p.createdAt || Date.now()).toLocaleDateString("en-IN"))}</td>
  <td class="actions">
    ${publicationAction({ section: "packages", row: p, csrf, page: paging.page })}
    <a class="btn btn-small btn-light" href="${withPage(`/admin/packages/${esc(p.id)}/edit`, paging.page)}">Edit</a>
    <form method="post" action="${withPage(`/admin/packages/${esc(p.id)}/delete`, paging.page)}" data-confirm="Delete this package? This cannot be undone.">
      <input type="hidden" name="_csrf" value="${esc(csrf)}">
      <button type="submit" class="btn btn-small btn-danger">Delete</button>
    </form>
  </td></tr>`,
    )
    .join("");
  return layout({
    title: "Packages",
    user,
    csrf,
    branding,
    flash,
    active: "packages",
    body: `
<div class="page-head">
  <h1>Packages</h1>
  <a class="btn" href="/admin/packages/new">+ Add package</a>
</div>
<div class="notice ${featuredCount > MAX_FEATURED_PACKAGES ? "error" : "ok"}">
  <strong>Hero slider: ${featuredCount} / ${MAX_FEATURED_PACKAGES} featured slots selected.</strong>
  ${
    featuredCount > MAX_FEATURED_PACKAGES
      ? "Remove Featured from extra packages. Only the first five published featured packages appear in the hero."
      : `${Math.min(liveFeatured, MAX_FEATURED_PACKAGES)} currently eligible for display. Only published featured packages appear in the hero.`
  }
</div>
${
  packages.length
    ? `<div class="table-wrap"><table>
  <thead><tr><th>Order</th><th>Package</th><th>Category</th><th>Status</th><th>Updated</th><th></th></tr></thead>
  <tbody>${rows}</tbody></table></div>${adminPager(paging, "/admin/packages")}`
    : `<div class="panel"><p>No packages yet. Click <strong>Add package</strong>, or run <code>npm run seed:data</code> to import the existing ones.</p></div>`
}`,
  });
}

export function packageFormView({
  user,
  csrf,
  branding,
  mode,
  pkg = {},
  errors = {},
  categories = [],
  allPackages = [],
  flash = "",
  query,
}) {
  const editing = mode === "edit";
  const alreadyFeatured = allPackages.some(
    (p) => p.id === pkg.id && p.featured,
  );
  const selectedOthers = countFeaturedPackages(allPackages, pkg.id);
  const atLimit = selectedOthers >= MAX_FEATURED_PACKAGES && !alreadyFeatured;
  const featuredError = errors.featured || "";
  const err = (name) =>
    errors[name]
      ? `<small class="field-error">${esc(errors[name])}</small>`
      : "";
  const imageField = (name, label, hint = "") => `
    <label>${label}${hint ? ` <small class="muted">${hint}</small>` : ""}
      <input type="text" id="${name}" name="${name}" value="${esc(pkg[name])}" placeholder="https://... or upload below">${err(name)}
      <span class="upload-row"><input type="file" data-upload-for="${name}" data-folder="packages" accept="${IMAGE_ACCEPT}"><small data-upload-status class="muted"></small></span>
    </label>`;
  const text = (name, label, attrs = "") =>
    `<label>${label}<input name="${name}" value="${esc(pkg[name])}" ${attrs}>${err(name)}</label>`;
  const status = pkg.status || (editing ? "draft" : "published");
  const placeRow = (place = {}) => `<div class="place-row">
      <input name="placeName" value="${esc(place.name)}" placeholder="Place name" maxlength="100">
      <input name="placeDescription" value="${esc(place.description)}" placeholder="Short description" maxlength="300">
      <button type="button" class="btn btn-small btn-danger" data-remove-place>Remove</button>
    </div>`;

  return layout({
    title: editing ? "Edit package" : "Add package",
    user,
    csrf,
    branding,
    flash,
    active: "packages",
    scripts: adminScripts("ckeditor.js", "editor-common.js", "package-form.js"),
    body: `
<div class="page-head">
  <h1>${editing ? "Edit package" : "Add package"}</h1>
  <a class="btn btn-light" href="${withPage("/admin/packages", query)}">Back to packages</a>
</div>
${Object.keys(errors).length ? `<div class="notice error" role="alert">Please fix the highlighted fields.</div>` : ""}
<form id="packageForm" data-busy="Saving…" class="form" method="post" action="${withPage(editing ? `/admin/packages/${esc(pkg.id)}` : "/admin/packages", query)}" data-csrf="${esc(csrf)}">
  <input type="hidden" name="_csrf" value="${esc(csrf)}">

  <fieldset class="panel"><legend>Basics</legend>
    <div class="grid2">
      ${text("name", "Package name *", 'maxlength="120" required')}
      <label>Slug (URL)<input name="slug" value="${esc(pkg.slug)}" maxlength="80" placeholder="auto-generated from the name">${err("slug")}
        ${editing ? '<small class="muted">The previous live URL will redirect after successful publishing.</small>' : ""}</label>
    </div>
    <div class="grid2">
      ${text("title", "Page heading", 'maxlength="150" placeholder="Defaults to the package name"')}
      <label>Category *<input name="category" value="${esc(pkg.category)}" maxlength="60" list="categoryList" required placeholder="e.g. Trekking, Pilgrimage">${err("category")}
        <datalist id="categoryList">${categories.map((c) => `<option value="${esc(c)}">`).join("")}</datalist></label>
    </div>
    <label>Short description * <small class="muted">(shown on cards and under the heading)</small>
      <textarea name="description" rows="3" maxlength="400" required>${esc(pkg.description)}</textarea>${err("description")}</label>
  </fieldset>

  <fieldset class="panel"><legend>Journey details</legend>
    <div class="grid3">
      ${text("region", "Region", 'maxlength="60"')}
      ${text("departure", "Departure from", 'maxlength="60"')}
      ${text("duration", "Duration", 'maxlength="60" placeholder="e.g. 9 days"')}
    </div>
    <div class="grid3">
      ${text("price", "Price", 'maxlength="60" placeholder="e.g. From Rs. 25,000"')}
      <label>Display order<input type="number" name="sortOrder" value="${esc(pkg.sortOrder)}" min="0" max="9999" step="1" placeholder="auto">${err("sortOrder")}</label>
      <label>Status
        <select name="status">
          <option value="draft"${status === "draft" ? " selected" : ""}>Draft (not on the website)</option>
          <option value="published"${status === "published" ? " selected" : ""}>Published</option>
        </select>${err("status")}</label>
    </div>
    <div class="featured-field">
      <label class="check"><input type="checkbox" name="featured"${pkg.featured && !atLimit ? " checked" : ""} data-featured-limit="${atLimit ? "true" : "false"}" data-limit-message="${esc(FEATURED_LIMIT_ERROR)}" aria-describedby="featured-hint featured-error"> Featured (show in hero slider when published)</label>
      <small id="featured-hint" class="muted">${selectedOthers + (alreadyFeatured ? 1 : 0)} / ${MAX_FEATURED_PACKAGES} featured slots selected. Draft selections reserve a slot but are not visible on the website.</small>
      <small id="featured-error" class="field-error" role="alert"${featuredError ? "" : " hidden"}>${esc(featuredError)}</small>
    </div>
  </fieldset>

  <fieldset class="panel"><legend>Images</legend>
    <div class="grid2">
      ${imageField("banner", "Banner image", "(wide, home slider and package page)")}
      ${imageField("mobileBanner", "Mobile banner image", "(phones)")}
    </div>
    <div class="grid2">
      ${imageField("cover", "Cover image", "(cards and gallery)")}
      ${imageField("shareImage", "Share image", "(social previews, 1200x630)")}
    </div>
    ${text("imageAlt", "Image description (alt text)", 'maxlength="200"')}
  </fieldset>

  <fieldset class="panel"><legend>About this package</legend>
    <textarea id="longDescription" name="longDescription">${esc(pkg.longDescription)}</textarea>${err("longDescription")}
  </fieldset>

  <fieldset class="panel"><legend>Places to explore</legend>
    <div id="places">${(pkg.nearbyPlaces || []).map(placeRow).join("")}</div>
    <button type="button" class="btn btn-small btn-light" id="addPlace">+ Add place</button>
    <template id="placeTemplate">${placeRow()}</template>
  </fieldset>

  <fieldset class="panel"><legend>Itinerary and travel information</legend>
    <label>Day-wise itinerary (one day per line)<textarea name="itinerary" rows="7" maxlength="20000">${esc(pkg.itinerary)}</textarea></label>
    <label>Inclusions (one per line)<textarea name="inclusions" rows="4" maxlength="10000">${esc(pkg.inclusions)}</textarea></label>
    <label>Exclusions (one per line)<textarea name="exclusions" rows="4" maxlength="10000">${esc(pkg.exclusions)}</textarea></label>
    <label>Important travel information<textarea name="travelNotes" rows="5" maxlength="10000">${esc(pkg.travelNotes)}</textarea></label>
  </fieldset>
  <fieldset class="panel"><legend>Search engines (SEO)</legend>
    <label class="check"><input type="checkbox" name="noindex"${pkg.noindex ? " checked" : ""}> Exclude from search indexing and sitemap</label>
    ${text("seoTitle", "SEO title", 'maxlength="120" placeholder="Defaults to the page heading"')}
    <label>SEO description<textarea name="seoDescription" rows="2" maxlength="300" placeholder="Defaults to the short description">${esc(pkg.seoDescription)}</textarea></label>
  </fieldset>

  <div class="form-actions">
    <button type="submit" class="btn btn-publish" data-status-submit>${status === "published" ? "Save &amp; publish" : "Save as draft"}</button>
    <a class="btn btn-light" href="${withPage("/admin/packages", query)}">Cancel</a>
  </div>
</form>`,
  });
}
