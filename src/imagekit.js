// src/imagekit.js
// Builds ImageKit CDN URLs from the local "/images/..." paths stored in the database.
// Without IMAGEKIT_URL_ENDPOINT (or for external URLs) the path is unchanged,
// so the site keeps working from /public/images until images are uploaded.
const endpoint = String(import.meta.env.IMAGEKIT_URL_ENDPOINT || "").replace(
  /\/+$/,
  "",
);

export function ik(src, width) {
  if (!src || !endpoint || !String(src).startsWith("/")) return src;
  return endpoint + src + (width ? "?tr=w-" + width : "");
}
