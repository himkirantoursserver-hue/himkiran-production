// Admin branding uses the same saved website logo, without requiring a frontend build.
function httpsUrl(value) {
  if (typeof value !== "string" || /\s/.test(value)) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

export function adminBranding(settings, env = process.env) {
  const name = typeof settings?.brand === "string" && settings.brand.trim()
    ? settings.brand.trim().slice(0, 120)
    : "Himkiran";
  const raw = typeof settings?.logo === "string" ? settings.logo.trim() : "";
  if (/^\/images\/[\w./-]+$/.test(raw) && !raw.split("/").includes("..")) {
    const endpoint = httpsUrl(String(env.IMAGEKIT_URL_ENDPOINT || "").trim());
    return { name, logo: endpoint ? endpoint.replace(/\/+$/, "") + raw : raw };
  }
  return { name, logo: httpsUrl(raw) };
}

export async function loadAdminBranding(repos) {
  try {
    return adminBranding(await repos.content.getDocument("settings"));
  } catch {
    // A branding read failure must not block the admin dashboard.
    return adminBranding(null);
  }
}
