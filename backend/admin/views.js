// backend/admin/views.js
import { adminAssetUrl, adminScripts } from "./assetBundle.js";
import { adminPage, adminPager, withPage } from "./pagination.js";

export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

const FLASH = {
  created: "Blog created.",
  updated: "Blog updated.",
  deleted: "Blog deleted.",
  "package-created": "Package created.",
  "package-updated": "Package updated.",
  "package-deleted": "Package deleted.",
  published: "Changes saved. Website content and SEO refreshed.",
  "content-published":
    "Content published successfully. Website and SEO updated.",
  "content-unpublished": "Content moved to draft. Website and SEO updated.",
  "publish-failed":
    "Changes saved in the database, but the website cache could not refresh. The last available content may still be displayed. Retry Refresh website.",
};
export const flashMessage = (key) => FLASH[key] || "";

export function layout({
  title,
  user,
  csrf,
  active = "",
  flash = "",
  body,
  scripts = "",
  branding = {},
}) {
  const link = (href, label, key) =>
    `<a href="${href}"${active === key ? ' class="active" aria-current="page"' : ""}>${label}</a>`;
  const group = (label, links) =>
    `<div class="nav-group"><span class="nav-label">${label}</span>${links.join("")}</div>`;
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${esc(title)} | Himkiran Admin</title>
<link rel="stylesheet" href="${adminAssetUrl("admin.css")}">
</head><body class="admin-shell">
<aside class="sidebar" id="admin-sidebar">
  <a class="brand" href="/admin" aria-label="${esc(branding.name || "Himkiran")} admin dashboard">${branding.logo ? `<img class="admin-brand-logo" src="${esc(branding.logo)}" alt="${esc(branding.name || "Himkiran")}">` : `<span class="brand-mark" aria-hidden="true">H</span><span>${esc(branding.name || "Himkiran")}<small>Website admin</small></span>`}</a>
  <button type="button" class="sidebar-close btn btn-light" aria-label="Close navigation">Close menu</button>
  <nav aria-label="Admin navigation">
    ${group("Overview", [link("/admin", "Dashboard", "dashboard"), link("/admin/content/enquiries", "Enquiries", "enquiries")])}
    ${group("Content", [link("/admin/packages", "Tour packages", "packages"), link("/admin/blogs", "Blogs", "blogs"), link("/admin/content/gallery", "Gallery", "gallery"), link("/admin/content/faqs", "FAQs", "faqs")])}
    ${group("Website", [link("/admin/content/homepage", "Homepage", "homepage"), link("/admin/content/destinationsPage", "Destinations", "destinationsPage"), link("/admin/content/settings", "Settings", "settings")])}
  </nav>
  <div class="sidebar-bottom"><a class="website-link" href="/" target="_blank" rel="noopener noreferrer">View website &#8599;</a>
  <form method="post" action="/admin/logout" class="logout">
    <input type="hidden" name="_csrf" value="${esc(csrf)}">
    <span>${esc(user.name || user.email)}</span>
    <button type="submit" class="btn btn-light">Log out</button>
  </form></div>
</aside>
<div class="admin-workspace">
<header class="workspace-header">
  <button class="sidebar-toggle btn btn-light" type="button" aria-controls="admin-sidebar" aria-expanded="false" aria-label="Toggle navigation">Menu</button>
  <span class="workspace-title">${esc(title)}</span>
  <form method="post" action="/admin/publish" data-busy="Refreshing…">
    <input type="hidden" name="_csrf" value="${esc(csrf)}">
    <button type="submit" class="btn btn-publish">Refresh website</button>
  </form>
</header>
<main class="container">
${flash ? `<div class="notice ${flash.startsWith("Changes saved") ? "error" : "ok"}" role="status">${esc(flash)}</div>` : ""}
${body}
</main>
</div>
${scripts}
<script src="${adminAssetUrl("admin.js")}"></script>
</body></html>`;
}

export function loginView({ error = "", email = "", notice = "" } = {}) {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Admin login | Himkiran</title>
<link rel="stylesheet" href="${adminAssetUrl("admin.css")}">
</head><body class="login-page">
<form class="login-card" method="post" action="/admin/login">
  <h1>Himkiran Admin</h1>
  <p class="muted">Sign in to manage your website.</p>
  ${error ? `<div class="notice error" role="alert">${esc(error)}</div>` : ""}
  ${notice ? `<div class="notice ok" role="status">${esc(notice)}</div>` : ""}
  <label>Email<input type="email" name="email" value="${esc(email)}" autocomplete="username" required autofocus></label>
  <label>Password<input type="password" name="password" autocomplete="current-password" required></label>
  <a href="/admin/forgot-password">Forgot password?</a>
  <button type="submit" class="btn">Sign in</button>
</form>
<script src="${adminAssetUrl("admin.js")}"></script>
</body></html>`;
}

export function messageView({
  user,
  csrf,
  branding,
  title,
  message,
  backHref = "/admin",
  backLabel = "Back to dashboard",
}) {
  return layout({
    title,
    user,
    csrf,
    branding,
    body: `<h1>${esc(title)}</h1><p>${esc(message)}</p><p><a class="btn" href="${esc(backHref)}">${esc(backLabel)}</a></p>`,
  });
}

export function dashboardView({ user, csrf, flash, stats, publish, branding }) {
  const card = (label, value, href) =>
    `<a class="stat" href="${href || "#"}"><strong>${esc(value)}</strong><span>${esc(label)}</span></a>`;
  return layout({
    title: "Dashboard",
    user,
    csrf,
    branding,
    flash,
    active: "dashboard",
    body: `
<div class="page-head"><h1>Dashboard</h1></div>
<section class="stats">
  ${card("Blogs", stats.blogs, "/admin/blogs")}
  ${card("Published blogs", stats.published, "/admin/blogs")}
  ${card("Draft blogs", stats.drafts, "/admin/blogs")}
  ${card("Tour packages", stats.packages, "/admin/packages")}
  ${card("Gallery photos", stats.gallery, "/admin/content/gallery")}
  ${card("FAQs", stats.faqs, "/admin/content/faqs")}
</section>
<section class="panel"><h2>Website status</h2><p>Published content is updated automatically from the database. Use Refresh website only to retry or clear the cached content.</p>
<form method="post" action="/admin/publish"><input type="hidden" name="_csrf" value="${esc(csrf)}"><button class="btn" ${publish?.running ? "disabled" : ""}>Refresh website</button></form>
${publish?.last ? `<p>Last refresh: ${publish.last.ok ? "Successful" : "Failed — last available content may remain"} · ${esc(publish.last.at)}</p>` : ""}
</section>`,
  });
}

export function publicationAction({ section, row, csrf, page = 1 }) {
  const isPublished = row.status === "published";
  return `<form method="post" action="${withPage(`/admin/${section}/${esc(row.id)}/status`, page)}" data-busy="Working…"${isPublished ? ' data-confirm="Move this item to draft and remove it from the website?"' : ""}>
    <input type="hidden" name="_csrf" value="${esc(csrf)}">
    <input type="hidden" name="status" value="${isPublished ? "draft" : "published"}">
    <button type="submit" class="btn btn-small ${isPublished ? "btn-light" : "btn-publish"}">${isPublished ? "Unpublish" : "Publish"}</button>
  </form>`;
}
export function blogsView({ user, csrf, flash, blogs, tripNames, query, branding }) {
  const paging = adminPage(blogs, query);
  const rows = paging.items
    .map(
      (b) => `<tr>
  <td><a href="${withPage(`/admin/blogs/${esc(b.id)}/edit`, paging.page)}"><strong>${esc(b.title)}</strong></a><br><small class="muted">/travel-guides/${esc(b.slug)}/</small></td>
  <td>${esc(tripNames[b.packageId] || "-")}</td>
  <td><span class="badge ${b.status === "published" ? "badge-ok" : "badge-draft"}">${esc(b.status)}</span></td>
  <td>${esc(new Date(b.updatedAt || b.createdAt).toLocaleDateString("en-IN"))}</td>
  <td class="actions">
    ${publicationAction({ section: "blogs", row: b, csrf, page: paging.page })}
    <a class="btn btn-small btn-light" href="${withPage(`/admin/blogs/${esc(b.id)}/edit`, paging.page)}">Edit</a>
    <form method="post" action="${withPage(`/admin/blogs/${esc(b.id)}/delete`, paging.page)}" data-confirm="Delete this blog? This cannot be undone.">
      <input type="hidden" name="_csrf" value="${esc(csrf)}">
      <button type="submit" class="btn btn-small btn-danger">Delete</button>
    </form>
  </td></tr>`,
    )
    .join("");
  return layout({
    title: "Blogs",
    user,
    csrf,
    branding,
    flash,
    active: "blogs",
    body: `
<div class="page-head">
  <h1>Blogs</h1>
  <a class="btn" href="/admin/blogs/new">+ Add blog</a>
</div>
${
  blogs.length
    ? `<div class="table-wrap"><table>
  <thead><tr><th>Title</th><th>Destination</th><th>Status</th><th>Updated</th><th></th></tr></thead>
  <tbody>${rows}</tbody></table></div>${adminPager(paging, "/admin/blogs")}`
    : `<div class="panel"><p>No blogs yet. Click <strong>Add blog</strong> to write your first one, or run <code>npm run seed:data</code> to import the existing blogs.</p></div>`
}`,
  });
}

export function blogFormView({
  user,
  csrf,
  branding,
  mode,
  blog = {},
  errors = {},
  trips,
  query,
}) {
  const editing = mode === "edit";
  const err = (name) =>
    errors[name]
      ? `<small class="field-error">${esc(errors[name])}</small>`
      : "";
  const options = trips
    .map(
      (t) =>
        `<option value="${esc(t.id)}"${blog.packageId === t.id ? " selected" : ""}>${esc(t.name)}</option>`,
    )
    .join("");
  const status = blog.status || (editing ? "draft" : "published");
  return layout({
    title: editing ? "Edit blog" : "Add blog",
    user,
    csrf,
    branding,
    active: "blogs",
    scripts: adminScripts("ckeditor.js", "editor-common.js", "blog-form.js"),
    body: `
<div class="page-head">
  <h1>${editing ? "Edit blog" : "Add blog"}</h1>
  <a class="btn btn-light" href="${withPage("/admin/blogs", query)}">Back to blogs</a>
</div>
${Object.keys(errors).length ? `<div class="notice error" role="alert">Please fix the highlighted fields.</div>` : ""}
<form id="blogForm" data-busy="Saving…" class="panel form" method="post" action="${withPage(editing ? `/admin/blogs/${esc(blog.id)}` : "/admin/blogs", query)}" data-csrf="${esc(csrf)}">
  <input type="hidden" name="_csrf" value="${esc(csrf)}">
  <div class="grid2">
    <label>Title *<input name="title" value="${esc(blog.title)}" maxlength="200" required>${err("title")}</label>
    <label>Slug (URL)<input name="slug" value="${esc(blog.slug)}" maxlength="80" placeholder="auto-generated from the title">${err("slug")}</label>
  </div>
  <label>Summary * <small class="muted">(shown in the blog list and used as the page description)</small>
    <textarea name="summary" rows="3" maxlength="300" required>${esc(blog.summary)}</textarea>${err("summary")}</label>
  <div class="grid2">
    <label>Related destination
      <select name="packageId"><option value="">None</option>${options}</select>${err("packageId")}</label>
    <label>Status
      <select name="status">
        <option value="draft"${status === "draft" ? " selected" : ""}>Draft (not on the website)</option>
        <option value="published"${status === "published" ? " selected" : ""}>Published</option>
      </select>${err("status")}</label>
  </div>
  <div class="grid2">
    <label>Featured image URL
      <input type="text" id="featuredImage" name="featuredImage" value="${esc(blog.featuredImage)}" placeholder="https://... (optional)">${err("featuredImage")}
      <span class="upload-row"><input type="file" data-upload-for="featuredImage" data-folder="blogs" accept="image/jpeg,image/png,image/webp,image/gif"><small data-upload-status class="muted"></small></span></label>
    <label>Featured image description (alt text)
      <input name="featuredImageAlt" value="${esc(blog.featuredImageAlt)}" maxlength="200"></label>
  </div>
  <fieldset class="panel"><legend>Search engines (SEO)</legend>
    <label>SEO title<input name="seoTitle" maxlength="120" value="${esc(blog.seoTitle)}" placeholder="Defaults to blog title"></label>
    <label>SEO description<textarea name="seoDescription" rows="2" maxlength="300">${esc(blog.seoDescription)}</textarea></label>
    <label class="check"><input type="checkbox" name="noindex"${blog.noindex ? " checked" : ""}> Exclude from search indexing and sitemap</label>
  </fieldset>
  <label>Content *
    <textarea id="content" name="content">${esc(blog.content)}</textarea>${err("content")}</label>
  <div class="form-actions">
    <button type="submit" class="btn btn-publish" data-status-submit>${status === "published" ? "Save &amp; publish" : "Save as draft"}</button>
    <a class="btn btn-light" href="${withPage("/admin/blogs", query)}">Cancel</a>
  </div>
</form>`,
  });
}
