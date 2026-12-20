// backend/security/session.js
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const COOKIE = "hk_admin";
const MAX_AGE_SECONDS = 8 * 60 * 60;

function secret() {
  const value = String(process.env.SESSION_SECRET || "");
  if (value.length < 32) {
    throw new Error(
      "SESSION_SECRET must be set in .env (at least 32 characters). Generate one with: " +
        "node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"",
    );
  }
  return value;
}

const sign = (data) =>
  createHmac("sha256", secret()).update(data).digest("base64url");

export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || "").split(";")) {
    const index = part.indexOf("=");
    if (index > 0)
      out[part.slice(0, index).trim()] = part.slice(index + 1).trim();
  }
  return out;
}

const isSecure = (req) =>
  Boolean(req.socket?.encrypted) ||
  req.headers["x-forwarded-proto"] === "https";

export function createSessionCookie(req, userId, passwordHash) {
  const payload = {
    uid: userId,
    version: sign("password:" + String(passwordHash)),
    csrf: randomBytes(24).toString("base64url"),
    exp: Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const token = `${body}.${sign(body)}`;
  return cookieHeader(req, token, MAX_AGE_SECONDS);
}

export function clearSessionCookie(req) {
  return cookieHeader(req, "", 0);
}

function cookieHeader(req, value, maxAge) {
  return [
    `${COOKIE}=${value}`,
    "Path=/admin",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAge}`,
    isSecure(req) ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

// Returns { uid, csrf } for a valid, unexpired session, otherwise null.
export function readSession(req) {
  const token = parseCookies(req)[COOKIE];
  if (!token) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature || !safeEqual(signature, sign(body))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload.uid || !payload.csrf || payload.exp < Date.now() / 1000)
      return null;
    return { uid: payload.uid, csrf: payload.csrf, version: payload.version };
  } catch {
    return null;
  }
}

// Bind sessions to the current password without putting its hash in the cookie.
export function sessionMatchesUser(session, user) {
  return Boolean(session?.version && user?.role === "admin" &&
    session.uid === user.id && safeEqual(session.version, sign("password:" + String(user.passwordHash))));
}
