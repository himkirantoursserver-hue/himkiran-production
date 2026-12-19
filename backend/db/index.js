// backend/db/index.js
import "../loadEnv.js";
import { assertRepositories } from "./contracts.js";

// Register new databases here. Each loader must resolve to a module exporting
// `createRepositories(env)`.
const drivers = {
  mongo: () => import("./drivers/mongo/index.js"),
  file: () => import("./drivers/file/index.js"), // local JSON file, for development only
  // postgres: () => import("./drivers/postgres/index.js"),
};

let pending;

export function getRepositories() {
  if (!pending) {
    pending = (async () => {
      const name = String(process.env.DB_DRIVER || "mongo").toLowerCase();
      const load = drivers[name];
      if (!load) {
        throw new Error(
          `Unknown DB_DRIVER "${name}". Available: ${Object.keys(drivers).join(", ")}`,
        );
      }
      const { createRepositories } = await load();
      const repos = await createRepositories(process.env);
      assertRepositories(repos, name);
      return repos;
    })();
    pending.catch(() => {
      pending = undefined; // allow a retry after a failed connection
    });
  }
  return pending;
}

export async function closeRepositories() {
  if (!pending) return;
  const repos = await pending.catch(() => null);
  pending = undefined;
  await repos?.close?.();
}
