import { canResetPassword, requestPasswordReset, resetPassword } from "../services/passwordResetService.js";
import { createLimiter } from "../security/rateLimit.js";
import { clearSessionCookie } from "../security/session.js";
import { clientIp, isSameOrigin, readForm, redirect, sendHtml } from "./http.js";
import { forgotPasswordView, resetPasswordView } from "./passwordResetViews.js";

const requests = createLimiter({ limit: 3, windowMs: 15 * 60 * 1000 });
const resets = createLimiter({ limit: 10, windowMs: 15 * 60 * 1000 });
const privateHeaders = { "Referrer-Policy": "strict-origin" };
const reply = (res, status, html) => sendHtml(res, status, html, privateHeaders);

export async function handlePasswordRecovery(req, res, repos, url, pathname) {
  if (pathname !== "/admin/forgot-password" && pathname !== "/admin/reset-password") return false;
  const method = req.method;
  if (method !== "GET" && method !== "POST") {
    reply(res, 405, "Method not allowed");
    return true;
  }
  if (method === "POST" && !isSameOrigin(req)) {
    reply(res, 403, "Request blocked.");
    return true;
  }
  const ip = clientIp(req);
  if (pathname === "/admin/forgot-password") {
    if (method === "GET") {
      reply(res, 200, forgotPasswordView());
      return true;
    }
    // There is only one recovery inbox: an account-wide cap prevents mail floods
    // even when requests come from different IPs.
    if (requests.isBlocked(ip) || requests.isBlocked("admin-recovery-global")) {
      reply(res, 429, forgotPasswordView({ error: "Too many requests. Try again in 15 minutes." }));
      return true;
    }
    requests.hit(ip);
    requests.hit("admin-recovery-global");
    await readForm(req, 2048);
    // Generic response; no email address or account status is exposed.
    try {
      await requestPasswordReset(repos);
    } catch {
      console.error("Admin password recovery email could not be sent. Check mail and recovery configuration.");
    }
    reply(res, 200, forgotPasswordView({ submitted: true }));
    return true;
  }

  if (method === "GET") {
    const token = url.searchParams.get("token") || "";
    const valid = await canResetPassword(repos, token);
    reply(res, valid ? 200 : 400, resetPasswordView({ token, invalid: !valid }));
    return true;
  }
  if (resets.isBlocked(ip)) {
    reply(res, 429, resetPasswordView({ invalid: true, error: "Too many attempts. Try again in 15 minutes." }));
    return true;
  }
  resets.hit(ip);
  const form = await readForm(req, 10_000);
  const result = await resetPassword(repos, form);
  if (result.ok) {
    redirect(res, "/admin/login?reset=success", { "Set-Cookie": clearSessionCookie(req), ...privateHeaders });
  } else {
    const valid = await canResetPassword(repos, form.token);
    reply(res, 400, resetPasswordView({ token: form.token, invalid: !valid, error: result.error }));
  }
  return true;
}
