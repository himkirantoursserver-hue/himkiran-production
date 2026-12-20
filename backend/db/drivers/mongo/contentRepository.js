// backend/db/drivers/mongo/contentRepository.js
// Stores the JSON files from /data:
//   content_items      one row per item of an array file (packages, gallery, faqs...)
//   content_documents  one row per object file (settings, homepage...)
export function createContentRepository(db) {
  const items = db.collection("content_items");
  const documents = db.collection("content_documents");

  return {
    async listCollection(name) {
      const rows = await items
        .find({ collection: name })
        .sort({ position: 1 })
        .toArray();
      return rows.map((row) => row.data);
    },

    async saveCollection(
      name,
      list,
      { keyField = "id", overwrite = false } = {},
    ) {
      const result = { inserted: 0, updated: 0, skipped: 0 };
      for (const [position, data] of list.entries()) {
        const key = String(keyField ? data[keyField] : position);
        if (key === "undefined")
          throw new Error(`${name}[${position}] has no "${keyField}" field`);
        const _id = `${name}:${key}`;
        const body = { collection: name, key, position, data };
        if (overwrite) {
          const r = await items.replaceOne({ _id }, body, { upsert: true });
          r.upsertedCount ? result.inserted++ : result.updated++;
        } else {
          const r = await items.updateOne(
            { _id },
            { $setOnInsert: body },
            { upsert: true },
          );
          r.upsertedCount ? result.inserted++ : result.skipped++;
        }
      }
      return result;
    },

    async updateEnquiry(id, update, event) {
      const result = await items.updateOne(
        { _id: "enquiries:" + id, collection: "enquiries" },
        {
          $set: Object.fromEntries(
            Object.entries(update).map(([key, value]) => [
              "data." + key,
              value,
            ]),
          ),
          $push: { "data.history": event },
        },
      );
      return result.matchedCount === 1;
    },

    async deleteItem(name, key) {
      return (
        (await items.deleteOne({ _id: name + ":" + key })).deletedCount > 0
      );
    },
    async deleteCollection(name) {
      return (await items.deleteMany({ collection: name })).deletedCount;
    },

    async getDocument(name) {
      const row = await documents.findOne({ _id: name });
      return row ? row.data : null;
    },

    async saveDocument(name, data, { overwrite = false } = {}) {
      if (overwrite) {
        const r = await documents.replaceOne(
          { _id: name },
          { data },
          { upsert: true },
        );
        return r.upsertedCount ? "inserted" : "updated";
      }
      const r = await documents.updateOne(
        { _id: name },
        { $setOnInsert: { data } },
        { upsert: true },
      );
      return r.upsertedCount ? "inserted" : "skipped";
    },

    async deleteDocument(name) {
      return (await documents.deleteOne({ _id: name })).deletedCount > 0;
    },
  };
}
