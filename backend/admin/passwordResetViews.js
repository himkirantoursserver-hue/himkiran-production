import { esc } from "./views.js";
import { adminAssetUrl } from "./assetBundle.js";

function page(title, body) {
  return `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="strict-origin">
<title>${esc(title)} | Himkiran Admin</title>
<link rel="stylesheet" href="${adminAssetUrl("admin.css")}">
</head><body class="login-page"><main class="login-card">
<h1>${esc(title)}</h1>${body}
<p><a href="/admin/login">Back to sign in</a></p>
</main><script src="${adminAssetUrl("admin.js")}"></script></body></html>`;
}

export function forgotPasswordView({ submitted = false, error = "" } = {}) {
  return page(
    "Forgot password",
    `
<p class="muted">A secure link will be sent to the configured administrator email.</p>
${error ? `<div class="notice error" role="alert">${esc(error)}</div>` : ""}
${
  submitted
    ? '<div class="notice ok" role="status">If recovery is configured, a reset link has been sent. Check your inbox and spam folder.</div>'
    : '<form method="post" action="/admin/forgot-password"><button class="btn" type="submit">Send reset link</button></form>'
}`,
  );
}

export function resetPasswordView({
  token = "",
  invalid = false,
  error = "",
} = {}) {
  return page(
    "Reset password",
    `
${error ? `<div class="notice error" role="alert">${esc(error)}</div>` : ""}
${
  invalid
    ? '<p>This link is invalid or expired.</p><a href="/admin/forgot-password">Request a new link</a>'
    : `<form method="post" action="/admin/reset-password">
<input type="hidden" name="token" value="${esc(token)}">
<label>New password<input type="password" name="password" minlength="12" maxlength="128" autocomplete="new-password" required></label>
<label>Confirm password<input type="password" name="confirm" minlength="12" maxlength="128" autocomplete="new-password" required></label>
<button class="btn" type="submit">Reset password</button></form>`
}`,
  );
}
