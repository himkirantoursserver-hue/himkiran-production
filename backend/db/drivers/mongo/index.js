// backend/db/drivers/mongo/index.js
import { MongoClient } from "mongodb";
import { createUserRepository } from "./userRepository.js";
import { createBlogRepository } from "./blogRepository.js";
import { createPackageRepository } from "./packageRepository.js";
import { createContentRepository } from "./contentRepository.js";

export async function createRepositories(env) {
  const uri = String(env.MONGODB_URI || "").trim();
  if (!uri) throw new Error("MONGODB_URI is not set in .env");

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  await client.connect();
  const db = client.db(String(env.MONGODB_DB || "himkiran").trim());

  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("blogs").createIndex({ slug: 1 }, { unique: true }),
    db.collection("packages").createIndex({ slug: 1 }, { unique: true }),
    db.collection("content_items").createIndex({ collection: 1, position: 1 }),
  ]);

  return {
    users: createUserRepository(db),
    blogs: createBlogRepository(db),
    packages: createPackageRepository(db),
    content: createContentRepository(db),
    close: () => client.close(),
  };
}
