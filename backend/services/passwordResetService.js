import { createHash, randomBytes } from "node:crypto";
import { hashPassword } from "../security/password.js";
import { safeEqual } from "../security/session.js";

const TTL_MS = 15 * 60 * 1000;
const validToken = (token) => typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
const tokenHash = (token) => createHash("sha256").update(token).digest("hex");

function recoveryEmail(env) {
  const email = String(env.ADMIN_SEED_EMAIL || "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
}

function resetOrigin(env) {
  const origin = new URL(env.ADMIN_RESET_BASE_URL || "https://www.himkirantours.in");
  if (origin.protocol !== "https:" || origin.username || origin.password ||
      origin.pathname !== "/" || origin.search || origin.hash) {
    throw new Error("ADMIN_RESET_BASE_URL must be a trusted HTTPS origin.");
  }
  return origin.origin;
}

async function configuredAdmin(repos, env) {
  const email = recoveryEmail(env);
  if (!email) return null;
  const user = await repos.users.findByEmail(email);
  return user?.role === "admin" && user.email === email ? user : null;
}

async function deliverMail(message) {
  const { sendMail } = await import("../mailer.js");
  await sendMail(message);
}

// Only the configured existing admin can receive a reset; never redirect a
// credential-recovery message to DUMMY_EMAIL. Never log tokens or passwords.
export async function requestPasswordReset(repos, {
  env = process.env, send = deliverMail, now = Date.now,
} = {}) {
  if (String(env.MAIL_TEST_MODE || "").toLowerCase() === "true") {
    throw new Error("Password recovery requires MAIL_TEST_MODE=false.");
  }
  const origin = resetOrigin(env);
  const user = await configuredAdmin(repos, env);
  if (!user) return false;
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now() + TTL_MS).toISOString();
  const stored = await repos.users.setPasswordReset(user.id, user.email,
    user.passwordHash, tokenHash(token), expiresAt);
  if (!stored) return false;
  const link = new URL("/admin/reset-password", origin);
  link.searchParams.set("token", token);
  const name = String(env.ADMIN_SEED_NAME || user.name || "Administrator");
  await send({
    to: user.email,
    subject: "Himkiran Admin password reset",
    text: "Hello " + name + ",\n\nReset your admin password using this one-time link (valid for 15 minutes):\n" +
      link.href + "\n\nIf you did not request this, ignore this email. Your password has not changed.",
  });
  return true;
}

async function resetUser(repos, token, env, now) {
  if (!validToken(token)) return null;
  const user = await configuredAdmin(repos, env);
  if (!user?.passwordReset?.hash ||
      !(user.passwordReset.expiresAt > new Date(now()).toISOString()) ||
      !safeEqual(user.passwordReset.hash, tokenHash(token))) return null;
  return user;
}

export async function canResetPassword(repos, token, {
  env = process.env, now = Date.now,
} = {}) {
  return Boolean(await resetUser(repos, token, env, now));
}

export async function resetPassword(repos, { token, password, confirm }, {
  env = process.env, now = Date.now,
} = {}) {
  const user = await resetUser(repos, token, env, now);
  if (!user) return { ok: false, error: "Invalid or expired reset link. Request a new link." };
  if (typeof password !== "string" || password.length < 12 || password.length > 128 ||
      password !== confirm) {
    return { ok: false, error: "Use 12–128 characters and enter matching passwords." };
  }
  const newHash = await hashPassword(password);
  // A simultaneous request or expiry must not allow a second reset.
  const ok = await repos.users.consumePasswordReset(user.id, user.email,
    tokenHash(token), newHash, new Date(now()).toISOString());
  return ok ? { ok: true } : { ok: false, error: "Invalid or expired reset link. Request a new link." };
}
