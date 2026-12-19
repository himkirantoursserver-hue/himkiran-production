// backend/db/drivers/mongo/blogRepository.js
import { fromDoc, toDoc, guardDuplicate } from "./mapper.js";

export function createBlogRepository(db) {
  const blogs = db.collection("blogs");
  return {
    async findAll() {
      const rows = await blogs.find().sort({ createdAt: -1 }).toArray();
      return rows.map(fromDoc);
    },
    async findById(id) {
      return fromDoc(await blogs.findOne({ _id: String(id) }));
    },
    async findBySlug(slug) {
      return fromDoc(await blogs.findOne({ slug: String(slug) }));
    },
    async create(blog) {
      const doc = toDoc(blog);
      await guardDuplicate(() => blogs.insertOne(doc));
      return fromDoc(doc);
    },
    async update(id, patch) {
      const { id: _ignored, ...fields } = patch;
      const result = await guardDuplicate(() =>
        blogs.updateOne({ _id: String(id) }, { $set: fields }),
      );
      if (!result.matchedCount) return null;
      return fromDoc(await blogs.findOne({ _id: String(id) }));
    },
    async delete(id) {
      return (await blogs.deleteOne({ _id: String(id) })).deletedCount > 0;
    },
    count: () => blogs.countDocuments(),
    async saveMany(list, { overwrite = false } = {}) {
      const result = { inserted: 0, updated: 0, skipped: 0 };
      for (const blog of list) {
        const { _id, ...body } = toDoc(blog);
        if (overwrite) {
          const r = await blogs.replaceOne({ _id }, body, { upsert: true });
          r.upsertedCount ? result.inserted++ : result.updated++;
        } else {
          const r = await blogs.updateOne(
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
