// Keep the existing settings.socials array schema; recognize platforms by URL host.
export const SOCIAL_PLATFORMS = [
  {
    id: "instagram",
    name: "Instagram",
    domains: ["instagram.com"],
    placeholder: "https://www.instagram.com/yourprofile/",
  },
  {
    id: "facebook",
    name: "Facebook",
    domains: ["facebook.com", "fb.com"],
    placeholder: "https://www.facebook.com/yourpage/",
  },
  {
    id: "youtube",
    name: "YouTube",
    domains: ["youtube.com", "youtu.be"],
    placeholder: "https://www.youtube.com/@yourchannel",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    domains: ["linkedin.com"],
    placeholder: "https://www.linkedin.com/company/yourcompany/",
  },
  {
    id: "x",
    name: "X (Twitter)",
    domains: ["x.com", "twitter.com"],
    placeholder: "https://x.com/yourprofile",
  },
];

export function socialPlatform(value) {
  try {
    if (typeof value !== "string" || /\s/.test(value)) return null;
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      return null;
    const host = url.hostname.toLowerCase();
    return (
      SOCIAL_PLATFORMS.find((p) =>
        p.domains.some(
          (domain) => host === domain || host.endsWith("." + domain),
        ),
      ) || null
    );
  } catch {
    return null;
  }
}

export function configuredSocials(socials) {
  const rows = Array.isArray(socials) ? socials : [];
  return SOCIAL_PLATFORMS.flatMap((platform) => {
    const row = rows.find(
      (row) => socialPlatform(row?.url)?.id === platform.id,
    );
    return row ? [{ id: platform.id, name: platform.name, url: row.url }] : [];
  });
}

// Preserve legacy entries that are not one of the five supported platforms.
// Only an explicitly submitted platform field can change/remove that platform.
export function updateSocials(existing, form) {
  let rows = Array.isArray(existing) ? [...existing] : [];
  for (const platform of SOCIAL_PLATFORMS) {
    const field = "social_" + platform.id;
    if (!Object.hasOwn(form, field)) continue;
    if (typeof form[field] !== "string" || form[field].length > 2048)
      throw new Error("Invalid " + platform.name + " URL.");
    const value = form[field].trim();
    if (value && socialPlatform(value)?.id !== platform.id)
      throw new Error("Enter a valid HTTPS " + platform.name + " URL.");
    rows = rows.filter((row) => socialPlatform(row?.url)?.id !== platform.id);
    if (value) rows.push({ name: platform.name, url: value });
  }
  return rows;
}
