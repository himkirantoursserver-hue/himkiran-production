// Compatibility entry point for admin save routes. No build subprocess at runtime.
import { runtimeContent } from "./runtimeContent.js";
export const getPublishState = () => runtimeContent.state();
export async function publishSite(repos) {
  try {
    await runtimeContent.invalidate(repos);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
