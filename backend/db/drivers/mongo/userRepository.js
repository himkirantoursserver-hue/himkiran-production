// backend/db/drivers/mongo/userRepository.js
import { randomUUID } from "node:crypto";
import { fromDoc, guardDuplicate } from "./mapper.js";

export function createUserRepository(db) {
  const users = db.collection("users");
  return {
    async findByEmail(email) {
      return fromDoc(
        await users.findOne({ email: String(email).trim().toLowerCase() }),
      );
    },
    async findById(id) {
      return fromDoc(await users.findOne({ _id: String(id) }));
    },
    async create({ email, name, passwordHash, role = "admin" }) {
      const doc = {
        _id: randomUUID(),
        email: String(email).trim().toLowerCase(),
        name,
        passwordHash,
        role,
        createdAt: new Date().toISOString(),
      };
      await guardDuplicate(() => users.insertOne(doc));
      return fromDoc(doc);
    },
    async updatePasswordHash(id, passwordHash) {
      const result = await users.updateOne(
        { _id: String(id) },
        { $set: { passwordHash } },
      );
      return result.matchedCount > 0;
    },
    count: () => users.countDocuments(),
    async delete(id) {
      return (await users.deleteOne({ _id: String(id) })).deletedCount > 0;
    },
  };
}
