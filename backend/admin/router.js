// backend/admin/router.js
import "../loadEnv.js";
import { getAdminAsset } from "./assetBundle.js";
import { handlePasswordRecovery } from "./passwordResetRoutes.js";
import { contentExists, contentView, saveContent } from "./contentViews.js";
import { getRepositories } from "../db/index.js";
import { authenticate } from "../services/authService.js";
import { createBlog, updateBlog } from "../services/blogService.js";
import {
  createPackage,
  deletePackage,
  updatePackage,
} from "../services/packageService.js";
import { getPublishState, publishSite } from "../services/publishService.js";
import { MAX_UPLOAD_BYTES, uploadImage } from "../services/uploadService.js";
import {
  clearSessionCookie,
  createSessionCookie,
  readSession,
  safeEqual,
  sessionMatchesUser,
} from "../security/session.js";
import { createLimiter } from "../security/rateLimit.js";
import {
  clientIp,
  isSameOrigin,
  readBody,
  readForm,
  redirect,
  sendAsset,
  sendHtml,
  sendJson,
} from "./http.js";
import { packageFormView, packagesView } from "./packageViews.js";
import { withPage } from "./pagination.js";
import { loadAdminBranding } from "./branding.js";
import { saveGalleryBatch } from "../services/galleryBatch.js";
import {
  blogFormView,
  blogsView,
  dashboardView,
  flashMessage,
  loginView,
  messageView,
} from "./views.js";

const loginLimiter = createLimiter({ limit: 8, windowMs: 15 * 60 * 1000 });

// The database is authoritative, including when the package list is empty.
async function loadTrips(repos) {
  const trips = await repos.packages.findAll();
  return trips
    .filter((t) => t.id && t.name)
    .map((t) => ({ id: t.id, name: t.name }));
}

async function loadCategories(repos) {
  const all = await repos.packages.findAll();
  return [...new Set(all.map((p) => p.category).filter(Boolean))];
}

export async function handleAdmin(req, res) {
  const url = new URL(req.originalUrl || req.url, "http://localhost");
  const pathname =
    decodeURIComponent(url.pathname).replace(/\/+$/, "") || "/admin";
  const method = req.method;

  try {
    // Public admin assets (no secrets in them)
    const assetMatch = pathname.match(/^\/admin\/assets\/([\w.-]+)$/);
    if (assetMatch && method === "GET") {
      const asset = getAdminAsset(assetMatch[1]);
      if (!asset) return sendHtml(res, 404, "Not found");
      return sendAsset(res, asset.body, asset.type);
    }

    const repos = await getRepositories();
    if (await handlePasswordRecovery(req, res, repos, url, pathname)) return;
    const session = readSession(req);
    const sessionUser = session
      ? await repos.users.findById(session.uid)
      : null;
    const sessionValid = sessionMatchesUser(session, sessionUser);

    // ----- login / logout -----
    if (pathname === "/admin/login") {
      if (method === "GET") {
        return sessionValid
          ? redirect(res, "/admin")
          : sendHtml(
              res,
              200,
              loginView({
                notice:
                  url.searchParams.get("reset") === "success"
                    ? "Password updated. Sign in with your new password."
                    : "",
              }),
              session ? { "Set-Cookie": clearSessionCookie(req) } : {},
            );
      }
      if (method === "POST") {
        if (!isSameOrigin(req))
          return sendHtml(res, 403, loginView({ error: "Request blocked." }));
        const ip = clientIp(req);
        if (loginLimiter.isBlocked(ip)) {
          return sendHtml(
            res,
            429,
            loginView({
              error: "Too many attempts. Please try again in 15 minutes.",
            }),
          );
        }
        const form = await readForm(req, 10_000);
        const user = await authenticate(repos, form.email, form.password);
        if (!user) {
          loginLimiter.hit(ip);
          return sendHtml(
            res,
            401,
            loginView({
              error: "Invalid email or password.",
              email: form.email,
            }),
          );
        }
        loginLimiter.reset(ip);
        return redirect(res, "/admin", {
          "Set-Cookie": createSessionCookie(req, user.id, user.passwordHash),
        });
      }
      return sendHtml(res, 405, "Method not allowed");
    }

    // ----- everything below needs a logged-in admin -----
    const user = sessionUser;
    if (!sessionValid) {
      if (method === "GET") return redirect(res, "/admin/login");
      return sendJson(res, 401, { error: "Please log in again." });
    }
    const csrf = session.csrf;
    const base = { user, csrf, query: url.searchParams, branding: await loadAdminBranding(repos) };

    if (method === "POST") {
      if (!isSameOrigin(req))
        return sendJson(res, 403, { error: "Request blocked." });
    }
    // Reads the form and checks the CSRF token. Returns null (after replying) on failure.
    async function readCheckedForm() {
      const form = await readForm(req);
      if (!safeEqual(form._csrf || "", csrf)) {
        sendHtml(
          res,
          403,
          messageView({
            ...base,
            title: "Session expired",
            message: "Please go back, refresh the page and try again.",
          }),
        );
        return null;
      }
      return form;
    }

    if (pathname === "/admin/logout" && method === "POST") {
      if (!(await readCheckedForm())) return;
      return redirect(res, "/admin/login", {
        "Set-Cookie": clearSessionCookie(req),
      });
    }

    async function publishChange(location) {
      const result = await publishSite(repos);
      return redirect(res, result.ok ? location : "/admin?msg=publish-failed");
    }

    // ----- dashboard -----
    if (pathname === "/admin" && method === "GET") {
      const [blogs, packages, gallery, faqs] = await Promise.all([
        repos.blogs.findAll(),
        repos.packages.findAll(),
        repos.content.listCollection("gallery"),
        repos.content.listCollection("faqs"),
      ]);
      const published = blogs.filter((b) => b.status === "published").length;
      return sendHtml(
        res,
        200,
        dashboardView({
          ...base,
          flash: flashMessage(url.searchParams.get("msg")),
          stats: {
            blogs: blogs.length,
            published,
            drafts: blogs.length - published,
            packages: packages.length,
            gallery: gallery.length,
            faqs: faqs.length,
          },
          publish: getPublishState(),
        }),
      );
    }

    if (pathname === "/admin/publish" && method === "POST") {
      if (!(await readCheckedForm())) return;
      const result = await publishSite(repos);
      return redirect(
        res,
        result.ok ? "/admin?msg=published" : "/admin?msg=publish-failed",
      );
    }

    // ----- image upload (used by CKEditor and the featured image field) -----
    if (pathname === "/admin/upload" && method === "POST") {
      if (!safeEqual(req.headers["x-csrf-token"] || "", csrf)) {
        return sendJson(res, 403, {
          error: "Session expired. Please refresh the page.",
        });
      }
      const bytes = await readBody(req, MAX_UPLOAD_BYTES + 1024);
      const name = decodeURIComponent(
        String(req.headers["x-file-name"] || "image"),
      );
      const folder = url.searchParams.get("folder") || "blogs";
      return sendJson(res, 200, {
        url: await uploadImage(bytes, name, folder),
      });
    }

    if (pathname === "/admin/gallery/bulk" && method === "POST") {
      if (!safeEqual(req.headers["x-csrf-token"] || "", csrf))
        return sendJson(res, 403, { error: "Session expired. Please refresh the page." });
      let payload;
      try {
        payload = JSON.parse((await readBody(req, 128_000)).toString("utf8"));
      } catch (error) {
        return sendJson(res, error.status || 400, { error: "Invalid or oversized gallery request." });
      }
      const results = await saveGalleryBatch(repos, payload);
      const published = results.some((row) => row.ok) ? await publishSite(repos) : null;
      return sendJson(res, 200, { results, publishOk: published?.ok ?? null });
    }

    const contentMatch = pathname.match(/^\/admin\/content\/([A-Za-z]+)$/);
    if (contentMatch && contentExists(contentMatch[1])) {
      const name = contentMatch[1];
      if (method === "GET")
        return sendHtml(
          res,
          200,
          await contentView(
            repos,
            name,
            base,
            url.searchParams.get("saved") === "1" ? "Saved." : "",
          ),
        );
      if (method === "POST") {
        const form = await readCheckedForm();
        if (!form) return;
        try {
          await saveContent(repos, name, form, user);
        } catch (error) {
          return sendHtml(
            res,
            400,
            await contentView(repos, name, base, error.message),
          );
        }
        if (name !== "enquiries")
          return publishChange(
            ["gallery", "faqs", "homepage", "destinationsPage"].includes(name)
              ? withPage(pathname + "?saved=1" + (name === "gallery" && base.query.get("package") ? "&package=" + encodeURIComponent(base.query.get("package")) : ""), base.query)
              : "/admin?msg=published",
          );
        const target = new URLSearchParams(url.searchParams);
        target.set("saved", "1");
        return redirect(res, pathname + "?" + target);
      }
    }

    // ----- packages -----
    if (pathname === "/admin/packages" && method === "GET") {
      return sendHtml(
        res,
        200,
        packagesView({
          ...base,
          flash: flashMessage(url.searchParams.get("msg")),
          packages: await repos.packages.findAll(),
        }),
      );
    }

    if (pathname === "/admin/packages/new" && method === "GET") {
      return sendHtml(
        res,
        200,
        packageFormView({
          ...base,
          mode: "new",
          categories: await loadCategories(repos),
          allPackages: await repos.packages.findAll(),
        }),
      );
    }

    if (pathname === "/admin/packages" && method === "POST") {
      const form = await readCheckedForm();
      if (!form) return;
      const result = await createPackage(repos, form);
      if (result.errors) {
        return sendHtml(
          res,
          400,
          packageFormView({
            ...base,
            mode: "new",
            pkg: result.values,
            errors: result.errors,
            categories: await loadCategories(repos),
            allPackages: await repos.packages.findAll(),
          }),
        );
      }
      return publishChange("/admin/packages?msg=package-created");
    }

    const packageMatch = pathname.match(
      /^\/admin\/packages\/([\w-]+)(?:\/(edit|delete|status))?$/,
    );
    if (packageMatch) {
      const [, id, action] = packageMatch;
      const notFound = () =>
        sendHtml(
          res,
          404,
          messageView({
            ...base,
            title: "Not found",
            message: "That package does not exist.",
            backHref: "/admin/packages",
            backLabel: "Back to packages",
          }),
        );

      if (action === "status" && method === "POST") {
        const form = await readCheckedForm();
        if (!form) return;
        if (!["published", "draft"].includes(form.status))
          return sendJson(res, 400, { error: "Invalid publication status." });
        const record = await repos.packages.update(id, {
          status: form.status,
          updatedAt: new Date().toISOString(),
        });
        if (!record) return sendJson(res, 404, { error: "Content not found." });
        return publishChange(
          withPage("/admin/packages?msg=" +
            (form.status === "published"
              ? "content-published"
              : "content-unpublished"), base.query),
        );
      }

      if (action === "edit" && method === "GET") {
        const pkg = await repos.packages.findById(id);
        if (!pkg) return notFound();
        return sendHtml(
          res,
          200,
          packageFormView({
            ...base,
            mode: "edit",
            pkg,
            categories: await loadCategories(repos),
            allPackages: await repos.packages.findAll(),
          }),
        );
      }

      if (!action && method === "POST") {
        const form = await readCheckedForm();
        if (!form) return;
        const result = await updatePackage(repos, id, form);
        if (result.notFound) return notFound();
        if (result.errors) {
          return sendHtml(
            res,
            400,
            packageFormView({
              ...base,
              mode: "edit",
              pkg: { ...result.values, id },
              errors: result.errors,
              categories: await loadCategories(repos),
              allPackages: await repos.packages.findAll(),
            }),
          );
        }
        return publishChange(withPage("/admin/packages?msg=package-updated", base.query));
      }

      if (action === "delete" && method === "POST") {
        if (!(await readCheckedForm())) return;
        const result = await deletePackage(repos, id);
        if (result.blocked) {
          return sendHtml(
            res,
            409,
            messageView({
              ...base,
              title: "Cannot delete this package",
              message: result.blocked,
              backHref: "/admin/packages",
              backLabel: "Back to packages",
            }),
          );
        }
        return publishChange(withPage("/admin/packages?msg=package-deleted", base.query));
      }
    }

    // ----- blogs -----
    if (pathname === "/admin/blogs" && method === "GET") {
      const [blogs, trips] = await Promise.all([
        repos.blogs.findAll(),
        loadTrips(repos),
      ]);
      const tripNames = Object.fromEntries(trips.map((t) => [t.id, t.name]));
      return sendHtml(
        res,
        200,
        blogsView({
          ...base,
          flash: flashMessage(url.searchParams.get("msg")),
          blogs,
          tripNames,
        }),
      );
    }

    if (pathname === "/admin/blogs/new" && method === "GET") {
      return sendHtml(
        res,
        200,
        blogFormView({ ...base, mode: "new", trips: await loadTrips(repos) }),
      );
    }

    if (pathname === "/admin/blogs" && method === "POST") {
      const form = await readCheckedForm();
      if (!form) return;
      const trips = await loadTrips(repos);
      const result = await createBlog(
        repos,
        form,
        trips.map((t) => t.id),
      );
      if (result.errors) {
        return sendHtml(
          res,
          400,
          blogFormView({
            ...base,
            mode: "new",
            blog: result.values,
            errors: result.errors,
            trips,
          }),
        );
      }
      return publishChange("/admin/blogs?msg=created");
    }

    const blogMatch = pathname.match(
      /^\/admin\/blogs\/([\w-]+)(?:\/(edit|delete|status))?$/,
    );
    if (blogMatch) {
      const [, id, action] = blogMatch;

      if (action === "status" && method === "POST") {
        const form = await readCheckedForm();
        if (!form) return;
        if (!["published", "draft"].includes(form.status))
          return sendJson(res, 400, { error: "Invalid publication status." });
        const record = await repos.blogs.update(id, {
          status: form.status,
          updatedAt: new Date().toISOString(),
        });
        if (!record) return sendJson(res, 404, { error: "Content not found." });
        return publishChange(
          withPage("/admin/blogs?msg=" +
            (form.status === "published"
              ? "content-published"
              : "content-unpublished"), base.query),
        );
      }

      if (action === "edit" && method === "GET") {
        const blog = await repos.blogs.findById(id);
        if (!blog)
          return sendHtml(
            res,
            404,
            messageView({
              ...base,
              title: "Not found",
              message: "That blog does not exist.",
            }),
          );
        return sendHtml(
          res,
          200,
          blogFormView({
            ...base,
            mode: "edit",
            blog,
            trips: await loadTrips(repos),
          }),
        );
      }

      if (!action && method === "POST") {
        const form = await readCheckedForm();
        if (!form) return;
        const trips = await loadTrips(repos);
        const result = await updateBlog(
          repos,
          id,
          form,
          trips.map((t) => t.id),
        );
        if (result.notFound)
          return sendHtml(
            res,
            404,
            messageView({
              ...base,
              title: "Not found",
              message: "That blog does not exist.",
            }),
          );
        if (result.errors) {
          return sendHtml(
            res,
            400,
            blogFormView({
              ...base,
              mode: "edit",
              blog: { ...result.values, id },
              errors: result.errors,
              trips,
            }),
          );
        }
        return publishChange(withPage("/admin/blogs?msg=updated", base.query));
      }

      if (action === "delete" && method === "POST") {
        if (!(await readCheckedForm())) return;
        await repos.blogs.delete(id);
        return publishChange(withPage("/admin/blogs?msg=deleted", base.query));
      }
    }

    return sendHtml(
      res,
      404,
      messageView({
        ...base,
        title: "Page not found",
        message: "That admin page does not exist.",
      }),
    );
  } catch (error) {
    if (error.status)
      return sendJson(res, error.status, { error: error.message });
    console.error("Admin error:", error);
    const setup =
      /SESSION_SECRET|MONGODB_URI|DB_DRIVER|ECONN|selection|authentication/i.test(
        error.message,
      );
    return sendHtml(
      res,
      500,
      `<!doctype html><meta charset="utf-8"><title>Admin error</title><body style="font-family:sans-serif;max-width:560px;margin:60px auto"><h1>Admin is unavailable</h1><p>${
        setup ? "The admin is not configured correctly. " : ""
      }Check the server log for details.</p>${setup ? `<pre>${String(error.message).replace(/[<>&]/g, "")}</pre>` : ""}</body>`,
    );
  }
}
