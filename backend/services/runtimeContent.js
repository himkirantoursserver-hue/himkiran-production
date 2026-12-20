import { getRepositories } from "../db/index.js";
import {
  buildManifest,
  loadSiteSnapshot,
  oldManifest,
} from "./siteSnapshot.js";

export function publicSnapshot(snapshot) {
  const {
    settings,
    homepage,
    destinationsPage,
    gallery,
    faqs,
    packages,
    blogs,
    pages,
  } = snapshot;
  // Private itinerary records, users and enquiries are deliberately omitted.
  const publicSettings = Object.fromEntries(
    [
      "brand",
      "siteUrl",
      "phone",
      "whatsapp",
      "email",
      "address",
      "logo",
      "defaultShareImage",
      "gtm",
      "socials",
    ]
      .filter((key) => Object.hasOwn(settings, key))
      .map((key) => [key, settings[key]]),
  );
  return {
    settings: publicSettings,
    homepage,
    destinationsPage,
    gallery,
    faqs,
    packages,
    blogs,
    pages,
  };
}

export function createRuntimeContent({
  repositories = getRepositories,
  ttl = 30000,
  now = Date.now,
  initialManifest = oldManifest,
} = {}) {
  let current,
    pending,
    generation = 0;
  let expires = 0;
  let last = null;
  let previous;
  async function read(repos) {
    const source = repos || (await repositories());
    const snap = await loadSiteSnapshot(source, { includeItineraries: false });
    if (
      !snap.settings.siteUrl ||
      !/^https?:$/.test(new URL(snap.settings.siteUrl).protocol)
    )
      throw new Error("Invalid website URL");
    if (!previous) {
      previous =
        (await source.content.getDocument("siteRuntimeManifest")) ||
        (await initialManifest());
    }
    const manifest = buildManifest(snap, previous);
    if (JSON.stringify(manifest) !== JSON.stringify(previous)) {
      await source.content.saveDocument("siteRuntimeManifest", manifest, {
        overwrite: true,
      });
    }
    previous = manifest;
    return { snapshot: publicSnapshot(snap), manifest };
  }
  async function refresh(repos) {
    const revision = generation;
    if (!pending) {
      pending = read(repos)
        .then((value) => {
          current = value;
          expires = generation === revision ? now() + ttl : 0;
          last = { ok: true, at: new Date(now()).toISOString() };
          return value;
        })
        .catch((error) => {
          last = { ok: false, at: new Date(now()).toISOString() };
          // Only log safe diagnostic codes; DB driver messages can contain secrets.
          console.error(
            "Website content refresh failed:",
            error.name,
            error.code || "",
          );
          expires = now() + 5000;
          throw error;
        })
        .finally(() => {
          pending = undefined;
        });
    }
    return pending;
  }
  return {
    async get() {
      if (current && now() < expires) return current;
      try {
        return await refresh();
      } catch (error) {
        if (current) return current;
        throw error;
      }
    },
    async invalidate(repos) {
      generation++;
      expires = 0;
      // Wait for any pre-save read before fetching the newly committed state.
      if (pending) await pending.catch(() => {});
      return refresh(repos);
    },
    state() {
      return { running: Boolean(pending), last };
    },
  };
}
export const runtimeContent = createRuntimeContent();
