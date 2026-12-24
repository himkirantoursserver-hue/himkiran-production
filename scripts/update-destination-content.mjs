// Update the four existing package documents, without replacing them or changing identities.
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

const targets = {
  "trip-1": "milam-glacier",
  "trip-2": "adi-kailash-yatra",
  "trip-3": "om-parvat",
  "trip-4": "khaliya-top",
};
const limits = {
  title: 150,
  description: 400,
  longDescription: 20000,
  travelNotes: 10000,
  seoTitle: 120,
  seoDescription: 300,
};
const fields = [...Object.keys(limits), "nearbyPlaces"];

export function planDestinationUpdates(payload, documents) {
  if (!Array.isArray(payload) || payload.length !== Object.keys(targets).length)
    throw new Error("Invalid content: expected four packages.");
  const seen = new Set();
  return payload.map((entry) => {
    if (!entry || !Object.hasOwn(targets, entry._id) ||
        targets[entry._id] !== entry.slug || seen.has(entry._id))
      throw new Error("Invalid content: unknown or duplicate package identity.");
    seen.add(entry._id);
    const existing = documents.find((doc) => doc._id === entry._id);
    if (!existing || existing.slug !== entry.slug)
      throw new Error("Missing or changed package identity: " + entry._id);
    if (Object.keys(entry).some((key) => !["_id", "slug", ...fields].includes(key)))
      throw new Error("Invalid content: unexpected field.");
    for (const [key, max] of Object.entries(limits)) {
      if (typeof entry[key] !== "string" || !entry[key].trim() || entry[key].length > max)
        throw new Error("Invalid content: " + entry.slug + " " + key);
    }
    // These approved descriptions contain only simple paragraphs and subheadings.
    // Do not allow executable markup in editable JSON.
    if (entry.longDescription.replace(/<\/?(?:p|h3)>/g, "").includes("<"))
      throw new Error("Invalid content: unsupported HTML.");
    if (!Array.isArray(entry.nearbyPlaces) || !entry.nearbyPlaces.length ||
        entry.nearbyPlaces.length > 20 || entry.nearbyPlaces.some((place) =>
          !place || Object.keys(place).some((key) => !["name", "description"].includes(key)) ||
          typeof place.name !== "string" || !place.name.trim() || place.name.length > 100 ||
          typeof place.description !== "string" || !place.description.trim() || place.description.length > 300))
      throw new Error("Invalid content: places.");
    const patch = Object.fromEntries(fields.filter((key) =>
      !isDeepStrictEqual(existing[key], entry[key])).map((key) => [key, entry[key]]));
    return { existing, patch, slug: entry.slug };
  });
}

async function run() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && !["--preview", "--apply"].includes(args[0])))
    throw new Error("Usage: node scripts/update-destination-content.mjs [--preview|--apply]");
  const apply = args[0] === "--apply";
  const payload = JSON.parse(await readFile(new URL("./destination-content.json", import.meta.url), "utf8"));
  await import("../backend/loadEnv.js");
  if (String(process.env.DB_DRIVER || "mongo").toLowerCase() !== "mongo")
    throw new Error("MongoDB is required.");
  if (String(process.env.MONGODB_DB || "").trim() !== "himkiranDB")
    throw new Error("Expected MONGODB_DB=himkiranDB.");
  const uri = String(process.env.MONGODB_URI || "").trim();
  if (!uri) throw new Error("Missing MONGODB_URI.");
  const { MongoClient, BSON } = await import("mongodb");
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  try {
    await client.connect();
    const collection = client.db("himkiranDB").collection("packages");
    const documents = await collection.find({ _id: { $in: Object.keys(targets) } }).toArray();
    const plans = planDestinationUpdates(payload, documents);
    console.table(plans.map(({ slug, patch }) => ({ package: slug, fields: Object.keys(patch).join(", ") || "unchanged" })));
    const milam = plans.find((plan) => plan.slug === "milam-glacier").existing;
    for (const key of ["itinerary", "inclusions", "exclusions"]) {
      if (/birthi/i.test(String(milam[key] || "")))
        console.warn("Review Milam " + key + ": existing Birthi reference preserved pending itinerary confirmation.");
    }
    if (!apply) {
      console.log("Preview only: no database writes. Review scripts/destination-content.json before applying.");
      return;
    }
    const pending = plans.filter(({ patch }) => Object.keys(patch).length);
    if (!pending.length) {
      console.log("All approved content already matches.");
      return;
    }
    // Private backup is outside the application checkout and public web directory.
    const folder = join(homedir(), "himkiran-db-backups");
    await mkdir(folder, { recursive: true, mode: 0o700 });
    const file = join(folder, "destination-content-" + Date.now() + ".json");
    // BSON serialization preserves MongoDB types when available.
    await writeFile(file, BSON.EJSON.stringify(documents, { relaxed: false }), { mode: 0o600, flag: "wx" });
    console.log("Backup: " + file);
    let updated = 0;
    for (const { existing, patch, slug } of pending) {
      const filter = { _id: existing._id, slug };
      // Refuse to overwrite edits made after the preview read inside this run.
      for (const key of [...Object.keys(patch), "updatedAt"])
        filter[key] = Object.hasOwn(existing, key)
          ? { $eq: existing[key], $exists: true }
          : { $exists: false };
      const result = await collection.updateOne(filter, {
        $set: { ...patch, updatedAt: new Date().toISOString() },
      }, { upsert: false });
      if (result.matchedCount !== 1)
        throw new Error("Concurrent edit or missing package: " + slug + ". Already updated: " + updated + ". Backup is available.");
      updated++;
      console.log("Updated: " + slug);
    }
    console.log("Updated " + updated + " package(s). Refresh website content from admin.");
  } finally {
    await client.close();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch((error) => {
    const safe = /^(Usage:|Invalid content:|MongoDB is required|Expected MONGODB_DB|Missing MONGODB_URI|Missing or changed package identity:|Concurrent edit or missing package:)/.test(error.message);
    console.error(safe ? error.message : "Destination update failed: " + error.name + " " + (error.code || ""));
    process.exitCode = 1;
  });
}
