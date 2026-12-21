// Creates missing gallery slots in the existing MongoDB collection, never overwrites images.
import { pathToFileURL } from "node:url";

const packages = [
  {
    id: "trip-1", slug: "milam-glacier", photos: [
      ["milam-glacier", "Milam Glacier", "Rocky glacial landscape and Himalayan peaks at Milam Glacier in Kumaon"],
      ["johar-valley", "Johar Valley", "Mountain landscape along the Johar Valley trekking route"],
      ["milam-village", "Milam Village", "Traditional Himalayan village of Milam in the upper Johar Valley"],
      ["birthi-falls", "Birthi Falls", "Birthi waterfall surrounded by mountain slopes near Munsiyari"],
    ],
  },
  {
    id: "trip-2", slug: "adi-kailash-yatra", photos: [
      ["adi-kailash-peak", "Adi Kailash Peak", "Adi Kailash mountain peak in the Kumaon Himalaya"],
      ["parvati-kund", "Parvati Kund", "Sacred Parvati Kund lake and surrounding mountains near Adi Kailash"],
      ["kuti-village", "Kuti Village", "Himalayan village of Kuti on the Adi Kailash pilgrimage route"],
      ["dharchula", "Dharchula", "Mountain town of Dharchula along the Kali River"],
    ],
  },
  {
    id: "trip-3", slug: "om-parvat", photos: [
      ["om-parvat", "Om Parvat", "Om Parvat mountain with its characteristic snow formation"],
      ["nabidhang", "Nabidhang Viewpoint", "Himalayan mountain views from the Nabidhang viewpoint"],
      ["gunji-village", "Gunji Village", "Gunji village set among mountains on the Om Parvat route"],
      ["kali-river-valley", "Kali River Valley", "Mountain scenery along the Kali River valley in Kumaon"],
    ],
  },
  {
    id: "trip-4", slug: "khaliya-top", photos: [
      ["khaliya-summit", "Khaliya Top Summit", "Open mountain landscape at Khaliya Top near Munsiyari"],
      ["panchachuli", "Panchachuli Mountain Views", "Panchachuli Himalayan peaks viewed from the Khaliya Top trekking area"],
      ["alpine-meadows", "Alpine Meadows", "High-altitude grassy meadows on the Khaliya Top trekking route"],
      ["munsiyari", "Munsiyari", "Mountain town of Munsiyari with Himalayan peaks in the background"],
    ],
  },
];

const normalize = (s) => String(s || "").trim().toLowerCase();

export function planGallerySlots(packageDocs, galleryDocs) {
  // Check ALL target identities before planning any writes.
  for (const target of packages) {
    const pkg = packageDocs.find((p) => p._id === target.id);
    if (!pkg || pkg.slug !== target.slug)
      throw new Error("Missing or changed package identity: " + target.id + " (" + target.slug + ")");
  }
  const ids = new Set(galleryDocs.map((row) => row._id));
  let position = galleryDocs.reduce(
    (max, row) => Number.isSafeInteger(row.position) ? Math.max(max, row.position) : max,
    -1,
  ) + 1;
  const additions = [];
  const summary = [];
  for (const target of packages) {
    const current = galleryDocs.filter((row) => row.data?.packageId === target.id);
    const captions = new Set(current.map((row) => normalize(row.data?.caption)));
    let count = current.length;
    for (const [key, caption, alt] of target.photos) {
      if (count >= 4) break;
      const id = "slot-" + target.id + "-" + key;
      const _id = "gallery:" + id;
      if (ids.has(_id) || captions.has(normalize(caption))) continue;
      additions.push({
        _id, collection: "gallery", key: id, position: position++,
        data: { id, packageId: target.id, caption, alt, image: "" },
      });
      ids.add(_id);
      captions.add(normalize(caption));
      count++;
    }
    summary.push({ package: target.slug, existing: current.length, new: count - current.length, total: count });
  }
  return { additions, summary };
}

async function run() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== "--apply" && args[0] !== "--preview"))
    throw new Error("Usage: node scripts/fill-gallery-slots.mjs [--preview|--apply]");
  const apply = args[0] === "--apply";
  await import("../backend/loadEnv.js");
  if (String(process.env.DB_DRIVER || "mongo").toLowerCase() !== "mongo")
    throw new Error("MongoDB is required.");
  if (String(process.env.MONGODB_DB || "").trim() !== "himkiranDB")
    throw new Error("Expected MONGODB_DB=himkiranDB. Check the server environment.");
  const uri = String(process.env.MONGODB_URI || "").trim();
  if (!uri) throw new Error("Missing MONGODB_URI.");
  const { MongoClient } = await import("mongodb");
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  try {
    await client.connect();
    const db = client.db("himkiranDB");
    const items = db.collection("content_items");
    const [packageDocs, galleryDocs] = await Promise.all([
      db.collection("packages").find({ _id: { $in: packages.map((p) => p.id) } }, { projection: { slug: 1 } }).toArray(),
      items.find({ collection: "gallery" }).toArray(),
    ]);
    const { additions, summary } = planGallerySlots(packageDocs, galleryDocs);
    console.table(summary);
    if (!apply) {
      console.log("Preview only. No database changes. Run with --apply to insert.");
      return;
    }
    if (!additions.length) {
      console.log("No missing gallery slots to insert.");
      return;
    }
    const result = await items.bulkWrite(additions.map(({ _id, ...body }) => ({
      updateOne: { filter: { _id }, update: { $setOnInsert: body }, upsert: true },
    })), { ordered: true });
    console.log("Added " + result.upsertedCount + " gallery slots; existing records unchanged.");
  } finally {
    await client.close();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch((error) => {
    // DB errors may include secrets; print only our validation messages or a safe error type/code.
    const safe = /^(Usage:|MongoDB is required|Expected MONGODB_DB|Missing MONGODB_URI|Missing or changed package identity)/.test(error.message);
    console.error(safe ? error.message : "Gallery operation failed: " + error.name + " " + (error.code || ""));
    process.exitCode = 1;
  });
}
