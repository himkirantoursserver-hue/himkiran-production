// backend/db/contracts.js
/**
 * REPOSITORY CONTRACTS
 * --------------------
 * The admin, the seed scripts and the publish step only ever talk to these
 * repositories. To move to another database (for example PostgreSQL), add a folder
 * in backend/db/drivers/<name>/ whose index.js exports `createRepositories(env)`
 * returning { users, blogs, packages, content, close }, register it in backend/db/index.js,
 * set DB_DRIVER=<name>, and run `npm run db:check` to verify it behaves the same.
 *
 * All ids are strings. All dates are ISO-8601 strings. Methods return plain objects
 * (never driver-specific types such as ObjectId or Date).
 *
 * users
 *   findByEmail(email)                -> User | null      (email is case-insensitive)
 *   findById(id)                      -> User | null
 *   create({ email, name, passwordHash, role }) -> User     (throws { code: "DUPLICATE" })
 *   updatePasswordHash(id, hash)      -> boolean
 *   setPasswordReset(id, email, expectedHash, tokenHash, expiresAt) -> boolean
 *   consumePasswordReset(id, email, tokenHash, passwordHash, now) -> boolean
 *   Password-reset expiry and now are ISO strings; consumption must be atomic.
 *   count()                           -> number
 *   delete(id)                        -> boolean
 *   User = { id, email, name, role, passwordHash, createdAt }
 *
 * blogs
 *   findAll()                         -> Blog[]            (newest createdAt first)
 *   findById(id) / findBySlug(slug)   -> Blog | null
 *   create(blog)                      -> Blog              (throws { code: "DUPLICATE" } on slug)
 *   update(id, patch)                 -> Blog | null       (throws { code: "DUPLICATE" } on slug)
 *   delete(id)                        -> boolean
 *   count()                           -> number
 *   saveMany(blogs, { overwrite })    -> { inserted, updated, skipped }   (keyed by id)
 *   Blog = { id, slug, title, summary, packageId, status, content,
 *            featuredImage, featuredImageAlt, createdAt, updatedAt }
 *
 * packages  (the tour packages)
 *   findAll()                         -> Package[]         (sortOrder ascending)
 *   findById(id) / findBySlug(slug)   -> Package | null
 *   create(pkg)                       -> Package           (throws { code: "DUPLICATE" } on id or slug)
 *   update(id, patch)                 -> Package | null    (throws { code: "DUPLICATE" } on slug)
 *   delete(id)                        -> boolean
 *   count()                           -> number
 *   saveMany(packages, { overwrite }) -> { inserted, updated, skipped }   (keyed by id)
 *   Package = { id, slug, name, title, category, description, region, departure,
 *               duration, price, status, featured, sortOrder, banner, mobileBanner,
 *               cover, shareImage, imageAlt, seoTitle, seoDescription,
 *               longDescription (HTML), nearbyPlaces: [{ name, description }],
 *               createdAt, updatedAt }
 *
 * content  (website documents and collections)
 *   listCollection(name)              -> object[]          (original order)
 *   saveCollection(name, items, { keyField, overwrite }) -> { inserted, updated, skipped }
 *   writeGalleryItem(row, mode)       -> boolean (targeted new/slot/edit; slot requires blank image)
 *   updateEnquiry(id, patch, event)   -> boolean (atomic append)
 *   deleteCollection(name)            -> number
 *   getDocument(name)                 -> object | null
 *   saveDocument(name, object, { overwrite }) -> "inserted" | "updated" | "skipped"
 *   deleteDocument(name)              -> boolean
 */
const REQUIRED = {
  users: [
    "findByEmail",
    "findById",
    "create",
    "updatePasswordHash",
    "setPasswordReset",
    "consumePasswordReset",
    "count",
    "delete",
  ],
  blogs: [
    "findAll",
    "findById",
    "findBySlug",
    "create",
    "update",
    "delete",
    "count",
    "saveMany",
  ],
  packages: [
    "findAll",
    "findById",
    "findBySlug",
    "create",
    "update",
    "delete",
    "count",
    "saveMany",
  ],
  content: [
    "listCollection",
    "saveCollection",
    "updateEnquiry",
    "writeGalleryItem",
    "deleteCollection",
    "deleteItem",
    "getDocument",
    "saveDocument",
    "deleteDocument",
  ],
};

export function assertRepositories(repos, driverName) {
  for (const [group, methods] of Object.entries(REQUIRED)) {
    for (const method of methods) {
      if (typeof repos?.[group]?.[method] !== "function") {
        throw new Error(
          `DB driver "${driverName}" is missing ${group}.${method}()`,
        );
      }
    }
  }
}

export const duplicateError = (message = "Duplicate value") =>
  Object.assign(new Error(message), { code: "DUPLICATE" });
