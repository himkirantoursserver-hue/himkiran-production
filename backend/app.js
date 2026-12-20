// backend/app.js - every route of the backend lives here.
//
//   createApp({ serveSite: true })   production: API + admin + the built website (dist)
//   createApp({ serveSite: false })  development API only: Vite serves the website
//
// To add a new endpoint, add one entry to ROUTES below.
import "./loadEnv.js";
import { serveStaticSite } from "./staticSite.js";

const json = (res, status, body) => {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(body));
};

// Backend routes. Handlers are loaded on first use, so a missing mail or admin
// setup can never stop the public website from starting.
const ROUTES = [
  {
    name: "Health check",
    test: (p) => p === "/api/health",
    handle: (req, res) => json(res, 200, { ok: true }),
  },
  {
    name: "Public website content (development)",
    test: (p) => p === "/api/site-content",
    handle: async (req, res) => {
      if (req.method !== "GET")
        return json(res, 405, { error: "Method not allowed" });
      const { runtimeContent } = await import("./services/runtimeContent.js");
      return json(res, 200, (await runtimeContent.get()).snapshot);
    },
  },
  {
    name: "Enquiry form (sends e-mail)",
    test: (p) => p === "/api/enquiry",
    handle: async (req, res) => {
      const { handleEnquiry } = await import("./enquiry.js");
      return handleEnquiry(req, res);
    },
  },
  {
    name: "Admin panel",
    test: (p) => p === "/admin" || p.startsWith("/admin/"),
    handle: async (req, res) => {
      const { handleAdmin } = await import("./admin/router.js");
      return handleAdmin(req, res);
    },
  },
];

export function createApp({ serveSite = true } = {}) {
  return async function app(req, res) {
    try {
      const pathname = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );

      if (serveSite && pathname === "/api/site-content")
        return json(res, 404, { error: "Not found" });
      const route = ROUTES.find((r) => r.test(pathname));
      if (route) return await route.handle(req, res);

      // Unknown /api/... paths must never fall through to the website.
      if (pathname.startsWith("/api/"))
        return json(res, 404, { error: "Not found" });

      if (serveSite) return await serveStaticSite(req, res);

      return json(res, 404, {
        error: "Not found",
        note: "API-only mode: the website is served by Vite (npm run dev).",
      });
    } catch (error) {
      console.error("Request failed:", error);
      if (!res.headersSent)
        json(res, error instanceof URIError ? 400 : 500, {
          error: "Server error",
        });
      else res.end();
    }
  };
}

export const routeNames = () => ROUTES.map((r) => r.name);
