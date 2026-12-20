// backend/admin/http.js
const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "same-origin",
  "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' https: data: blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
};

export function sendHtml(res, status, body, headers = {}) {
  res.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    ...SECURITY_HEADERS,
    ...headers,
  });
  res.end(body);
}

export function sendJson(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    ...SECURITY_HEADERS,
  });
  res.end(JSON.stringify(body));
}

export function redirect(res, location, headers = {}) {
  res.writeHead(303, { Location: location, ...SECURITY_HEADERS, ...headers });
  res.end();
}

export function sendAsset(res, body, type) {
  res.writeHead(200, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
  });
  res.end(body);
}

export function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let rejected = false;
    const chunks = [];
    req.on("data", (chunk) => {
      if (rejected) return;
      size += chunk.length;
      if (size > limit) {
        rejected = true;
        reject(Object.assign(new Error("Request too large."), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => !rejected && resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

export async function readForm(req, limit = 2 * 1024 * 1024) {
  const text = (await readBody(req, limit)).toString("utf8");
  const out = Object.create(null);
  // A field that appears once is a string; a repeated field becomes an array.
  for (const [key, value] of new URLSearchParams(text)) {
    out[key] = key in out ? [].concat(out[key], value) : value;
  }
  return out;
}

// Validate against configured public origins instead of a proxy-rewritten Host.
// The password-reset form uses strict-origin so browser POSTs retain Origin
// without sending the reset token in the Referer.
const DEFAULT_ADMIN_ORIGINS = "https://himkirantours.in,https://www.himkirantours.in";

function trustedAdminOrigins(env) {
  const configured = String(env.ADMIN_ALLOWED_ORIGINS || DEFAULT_ADMIN_ORIGINS).split(",");
  if (env.ADMIN_RESET_BASE_URL) configured.push(env.ADMIN_RESET_BASE_URL);
  const allowed = new Set();
  for (const value of configured) {
    try {
      const url = new URL(value.trim());
      if (url.protocol === "https:" && !url.username && !url.password &&
          url.pathname === "/" && !url.search && !url.hash) allowed.add(url.origin);
    } catch { /* Invalid configuration is never a trusted origin. */ }
  }
  return allowed;
}

export function isSameOrigin(req, env = process.env) {
  const { origin, referer, "sec-fetch-site": fetchSite, host } = req.headers;
  if (fetchSite === "cross-site" || origin === "null") return false;
  const source = origin || referer;
  if (typeof source !== "string" || !source) return false;
  try {
    const url = new URL(source);
    // Origin is a serialized origin, never a URL with path or credentials.
    if (origin && origin !== url.origin) return false;
    if (trustedAdminOrigins(env).has(url.origin)) return true;
    // Preserve direct local testing; never trust arbitrary forwarded hosts.
    return env.NODE_ENV !== "production" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
      ["http:", "https:"].includes(url.protocol) &&
      url.host === host;
  } catch {
    return false;
  }
}

export const clientIp = (req) =>
  String(req.headers["x-forwarded-for"] || "")
    .split(",")[0]
    .trim() ||
  req.socket.remoteAddress ||
  "unknown";
