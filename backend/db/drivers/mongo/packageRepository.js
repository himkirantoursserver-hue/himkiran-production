// backend/db/drivers/mongo/packageRepository.js
import { fromDoc, toDoc, guardDuplicate } from "./mapper.js";

export function createPackageRepository(db) {
  const packages = db.collection("packages");
  return {
    async findAll() {
      const rows = await packages
        .find()
        .sort({ sortOrder: 1, name: 1 })
        .toArray();
      return rows.map(fromDoc);
    },
    async findById(id) {
      return fromDoc(await packages.findOne({ _id: String(id) }));
    },
    async findBySlug(slug) {
      return fromDoc(await packages.findOne({ slug: String(slug) }));
    },
    async create(pkg) {
      const doc = toDoc(pkg);
      await guardDuplicate(() => packages.insertOne(doc));
      return fromDoc(doc);
    },
    async update(id, patch) {
      const { id: _ignored, ...fields } = patch;
      const result = await guardDuplicate(() =>
        packages.updateOne({ _id: String(id) }, { $set: fields }),
      );
      if (!result.matchedCount) return null;
      return fromDoc(await packages.findOne({ _id: String(id) }));
    },
    async delete(id) {
      return (await packages.deleteOne({ _id: String(id) })).deletedCount > 0;
    },
    count: () => packages.countDocuments(),
    async saveMany(list, { overwrite = false } = {}) {
      const result = { inserted: 0, updated: 0, skipped: 0 };
      for (const pkg of list) {
        const { _id, ...body } = toDoc(pkg);
        if (overwrite) {
          const r = await packages.replaceOne({ _id }, body, { upsert: true });
          r.upsertedCount ? result.inserted++ : result.updated++;
        } else {
          const r = await packages.updateOne(
            { _id },
            { $setOnInsert: body },
            { upsert: true },
          );
          r.upsertedCount ? result.inserted++ : result.skipped++;
        }
      }
      return result;
    },
  };
}
