// One bulk request saves at most 20 individually uploaded ImageKit images.
export const MAX_GALLERY_BATCH = 20;
const bad = (message) => Object.assign(new Error(message), { status: 400 });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const required = (v, max, label) => {
  if (typeof v !== "string" || !v.trim() || v.trim().length > max)
    throw bad(label + " is required (maximum " + max + " characters).");
  return v.trim();
};
export function sameGalleryItem(a, b) {
  return Boolean(a && ["id", "packageId", "caption", "alt", "image"].every((k) => a[k] === b[k]));
}
export async function saveGalleryBatch(repos, payload) {
  const packageId = required(payload?.packageId, 80, "Package");
  if (!(await repos.packages.findById(packageId))) throw bad("Invalid package.");
  if (!Array.isArray(payload.entries) || !payload.entries.length || payload.entries.length > MAX_GALLERY_BATCH)
    throw bad("Select 1–20 images per batch.");
  const ids = new Set(), images = new Set(), clientIds = new Set();
  const entries = payload.entries.map((entry) => {
    const clientId = required(entry?.clientId, 36, "Upload ID");
    if (!uuid.test(clientId)) throw bad("Invalid upload ID.");
    const slotId = entry.slotId === "" ? "" : required(entry.slotId, 120, "Gallery slot");
    const id = slotId || "bulk-" + clientId;
    const image = required(entry.image, 500, "Image URL");
    if (!/^https:\/\/[^\s]+$/.test(image)) throw bad("Upload an image first.");
    if (ids.has(id) || images.has(image) || clientIds.has(clientId)) throw bad("Each image must use a different gallery slot and URL.");
    ids.add(id); images.add(image); clientIds.add(clientId);
    return { clientId, mode: slotId ? "slot" : "new", row: {
      id, packageId, image, caption: required(entry.caption, 300, "Caption"), alt: required(entry.alt, 300, "ALT text"),
    } };
  });
  const results = [];
  for (const { clientId, mode, row } of entries) {
    try {
      const ok = await repos.content.writeGalleryItem(row, mode);
      results.push({ clientId, ok, ...(ok ? {} : { error: "Slot is no longer empty or the record changed. Choose another empty slot or New gallery entry." }) });
    } catch (error) {
      console.error("Gallery save failed:", error.name, error.code || "");
      results.push({ clientId, ok: false, error: "Save failed. Retry without uploading again." });
    }
  }
  return results;
}
