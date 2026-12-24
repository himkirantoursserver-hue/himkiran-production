// backend/db/drivers/file/index.js
// DEVELOPMENT-ONLY driver: keeps everything in one JSON file (default .data/db.json).
// It exists so you can run the admin without MongoDB and as a reference
// implementation of the repository contract. Do not use it in production.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { duplicateError } from "../../contracts.js";
import { sameGalleryItem } from "../../../services/galleryBatch.js";

const now = () => new Date().toISOString();
const emptyDb = () => ({
  users: {},
  blogs: {},
  packages: {},
  collections: {},
  documents: {},
});

export async function createRepositories(env) {
  const file = path.resolve(env.DB_FILE || ".data/db.json");
  let queue = Promise.resolve();

  async function load() {
    try {
      return { ...emptyDb(), ...JSON.parse(await readFile(file, "utf8")) };
    } catch (error) {
      if (error.code === "ENOENT") return emptyDb();
      throw error;
    }
  }

  async function save(db) {
    await mkdir(path.dirname(file), { recursive: true });
    const temp = file + ".tmp";
    await writeFile(temp, JSON.stringify(db, null, 2));
    await rename(temp, file);
  }

  // Operations run one at a time so read-modify-write cycles never interleave.
  function run(operation, write = false) {
    const next = queue.then(async () => {
      const db = await load();
      const result = await operation(db);
      if (write) await save(db);
      return result;
    });
    queue = next.catch(() => {});
    return next;
  }

  const lower = (email) => String(email).trim().toLowerCase();

  const users = {
    findByEmail: (email) =>
      run(
        (db) =>
          Object.values(db.users).find((u) => u.email === lower(email)) || null,
      ),
    findById: (id) => run((db) => db.users[String(id)] || null),
    create: ({ email, name, passwordHash, role = "admin" }) =>
      run((db) => {
        if (Object.values(db.users).some((u) => u.email === lower(email))) {
          throw duplicateError("A user with this email already exists.");
        }
        const user = {
          id: randomUUID(),
          email: lower(email),
          name,
          passwordHash,
          role,
          createdAt: now(),
        };
        db.users[user.id] = user;
        return user;
      }, true),
    updatePasswordHash: (id, passwordHash) =>
      run((db) => {
        const user = db.users[String(id)];
        if (!user) return false;
        user.passwordHash = passwordHash;
        delete user.passwordReset;
        return true;
      }, true),
    setPasswordReset: (id, email, expectedHash, hash, expiresAt) =>
      run((db) => {
        const user = db.users[String(id)];
        if (
          !user ||
          user.email !== email ||
          user.role !== "admin" ||
          user.passwordHash !== expectedHash
        )
          return false;
        user.passwordReset = { hash, expiresAt };
        return true;
      }, true),
    consumePasswordReset: (id, email, hash, passwordHash, now) =>
      run((db) => {
        const user = db.users[String(id)];
        if (
          !user ||
          user.email !== email ||
          user.role !== "admin" ||
          user.passwordReset?.hash !== hash ||
          !(user.passwordReset.expiresAt > now)
        )
          return false;
        user.passwordHash = passwordHash;
        delete user.passwordReset;
        return true;
      }, true),
    count: () => run((db) => Object.keys(db.users).length),
    delete: (id) => run((db) => delete db.users[String(id)], true),
  };

  const slugTaken = (db, slug, exceptId) =>
    Object.values(db.blogs).some((b) => b.slug === slug && b.id !== exceptId);

  const blogs = {
    findAll: () =>
      run((db) =>
        Object.values(db.blogs).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt),
        ),
      ),
    findById: (id) => run((db) => db.blogs[String(id)] || null),
    findBySlug: (slug) =>
      run((db) => Object.values(db.blogs).find((b) => b.slug === slug) || null),
    create: (blog) =>
      run((db) => {
        if (slugTaken(db, blog.slug)) throw duplicateError();
        db.blogs[blog.id] = { ...blog };
        return db.blogs[blog.id];
      }, true),
    update: (id, patch) =>
      run((db) => {
        const current = db.blogs[String(id)];
        if (!current) return null;
        const { id: _ignored, ...fields } = patch;
        if (fields.slug && slugTaken(db, fields.slug, current.id))
          throw duplicateError();
        db.blogs[current.id] = { ...current, ...fields };
        return db.blogs[current.id];
      }, true),
    delete: (id) => run((db) => delete db.blogs[String(id)], true),
    count: () => run((db) => Object.keys(db.blogs).length),
    saveMany: (list, { overwrite = false } = {}) =>
      run((db) => {
        const result = { inserted: 0, updated: 0, skipped: 0 };
        for (const blog of list) {
          const exists = Boolean(db.blogs[blog.id]);
          if (exists && !overwrite) result.skipped++;
          else {
            db.blogs[blog.id] = { ...blog };
            exists ? result.updated++ : result.inserted++;
          }
        }
        return result;
      }, true),
  };

  const packageSlugTaken = (db, slug, exceptId) =>
    Object.values(db.packages).some(
      (p) => p.slug === slug && p.id !== exceptId,
    );

  const packages = {
    findAll: () =>
      run((db) =>
        Object.values(db.packages).sort(
          (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
        ),
      ),
    findById: (id) => run((db) => db.packages[String(id)] || null),
    findBySlug: (slug) =>
      run(
        (db) => Object.values(db.packages).find((p) => p.slug === slug) || null,
      ),
    create: (pkg) =>
      run((db) => {
        if (db.packages[pkg.id] || packageSlugTaken(db, pkg.slug))
          throw duplicateError();
        db.packages[pkg.id] = { ...pkg };
        return db.packages[pkg.id];
      }, true),
    update: (id, patch) =>
      run((db) => {
        const current = db.packages[String(id)];
        if (!current) return null;
        const { id: _ignored, ...fields } = patch;
        if (fields.slug && packageSlugTaken(db, fields.slug, current.id))
          throw duplicateError();
        db.packages[current.id] = { ...current, ...fields };
        return db.packages[current.id];
      }, true),
    delete: (id) => run((db) => delete db.packages[String(id)], true),
    count: () => run((db) => Object.keys(db.packages).length),
    saveMany: (list, { overwrite = false } = {}) =>
      run((db) => {
        const result = { inserted: 0, updated: 0, skipped: 0 };
        for (const pkg of list) {
          const exists = Boolean(db.packages[pkg.id]);
          if (exists && !overwrite) result.skipped++;
          else {
            db.packages[pkg.id] = { ...pkg };
            exists ? result.updated++ : result.inserted++;
          }
        }
        return result;
      }, true),
  };

  const content = {
    listCollection: (name) =>
      run((db) =>
        Object.values(db.collections[name] || {})
          .sort((a, b) => a.position - b.position)
          .map((row) => row.data),
      ),
    saveCollection: (name, list, { keyField = "id", overwrite = false } = {}) =>
      run((db) => {
        const result = { inserted: 0, updated: 0, skipped: 0 };
        const bucket = (db.collections[name] ||= {});
        for (const [position, data] of list.entries()) {
          const key = String(keyField ? data[keyField] : position);
          if (key === "undefined")
            throw new Error(`${name}[${position}] has no "${keyField}" field`);
          const exists = Boolean(bucket[key]);
          if (exists && !overwrite) result.skipped++;
          else {
            bucket[key] = { key, position, data };
            exists ? result.updated++ : result.inserted++;
          }
        }
        return result;
      }, true),
    writeGalleryItem: (row, mode) =>
      run((db) => {
        const bucket = (db.collections.gallery ||= {});
        const current = bucket[row.id];
        if (sameGalleryItem(current?.data, row)) return true;
        if (mode === "slot" || mode === "edit") {
          if (!current || (mode === "slot" && (current.data.packageId !== row.packageId || current.data.image))) return false;
          current.data = row;
          return true;
        }
        if (current) return false;
        const position = Object.values(bucket).reduce((max, item) => Math.max(max, item.position), -1) + 1;
        bucket[row.id] = { key: row.id, position, data: row };
        return true;
      }, true),
    updateEnquiry: (id, update, event) =>
      run((db) => {
        const row = db.collections.enquiries?.[id];
        if (!row) return false;
        row.data = {
          ...row.data,
          ...update,
          history: [...(row.data.history || []), event],
        };
        return true;
      }, true),
    deleteItem: (name, key) =>
      run((db) => delete (db.collections[name] || {})[key], true),
    deleteCollection: (name) =>
      run((db) => {
        const count = Object.keys(db.collections[name] || {}).length;
        delete db.collections[name];
        return count;
      }, true),
    getDocument: (name) => run((db) => db.documents[name] ?? null),
    saveDocument: (name, data, { overwrite = false } = {}) =>
      run((db) => {
        const exists = name in db.documents;
        if (exists && !overwrite) return "skipped";
        db.documents[name] = data;
        return exists ? "updated" : "inserted";
      }, true),
    deleteDocument: (name) => run((db) => delete db.documents[name], true),
  };

  return { users, blogs, packages, content, close: async () => {} };
}
