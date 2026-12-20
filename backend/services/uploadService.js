// backend/services/uploadService.js
import "../loadEnv.js";

const MAX_BYTES = 5 * 1024 * 1024;

// Checks the real file signature, not just the name the browser sent.
function detectImage(bytes) {
  const hex = bytes.subarray(0, 12).toString("hex");
  if (hex.startsWith("ffd8ff")) return { ext: "jpg", mime: "image/jpeg" };
  if (hex.startsWith("89504e470d0a1a0a"))
    return { ext: "png", mime: "image/png" };
  if (hex.startsWith("47494638")) return { ext: "gif", mime: "image/gif" };
  if (
    hex.startsWith("52494646") &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  )
    return { ext: "webp", mime: "image/webp" };
  return null;
}

export const MAX_UPLOAD_BYTES = MAX_BYTES;

// Uploads an image to ImageKit (folder /blogs or /packages) and returns its public URL.
export const UPLOAD_FOLDERS = [
  "blogs",
  "packages",
  "gallery",
  "pages",
  "settings",
];

export async function uploadImage(bytes, originalName, folder = "blogs") {
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey) {
    throw Object.assign(
      new Error("ImageKit is not configured (IMAGEKIT_PRIVATE_KEY)."),
      { status: 503 },
    );
  }
  if (!bytes.length || bytes.length > MAX_BYTES) {
    throw Object.assign(new Error("Image must be between 1 byte and 5 MB."), {
      status: 413,
    });
  }
  const type = detectImage(bytes);
  if (!type) {
    throw Object.assign(
      new Error("Only JPG, PNG, GIF or WebP images are allowed."),
      { status: 415 },
    );
  }

  const base =
    String(originalName || "image")
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "image";
  const fileName = `${Date.now()}-${base}.${type.ext}`;

  const form = new FormData();
  form.append("file", new Blob([bytes], { type: type.mime }), fileName);
  form.append("fileName", fileName);
  form.append(
    "folder",
    "/" + (UPLOAD_FOLDERS.includes(folder) ? folder : "blogs"),
  );
  form.append("useUniqueFileName", "true");

  const response = await fetch(
    "https://upload.imagekit.io/api/v1/files/upload",
    {
      method: "POST",
      headers: {
        Authorization:
          "Basic " + Buffer.from(privateKey + ":").toString("base64"),
      },
      body: form,
    },
  );
  const body = await response.json().catch(() => ({}));
  if (
    !response.ok ||
    typeof body.url !== "string" ||
    !/^https:\/\/[^\s]+$/.test(body.url)
  ) {
    console.error(
      "ImageKit upload failed:",
      response.status,
      body.message || "",
    );
    throw Object.assign(new Error("Image upload failed. Please try again."), {
      status: 502,
    });
  }
  return body.url;
}
