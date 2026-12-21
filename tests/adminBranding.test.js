import test from "node:test";
import assert from "node:assert/strict";
import { adminBranding, loadAdminBranding } from "../backend/admin/branding.js";

test("saved ImageKit logo is used with business name", () => {
  assert.deepEqual(adminBranding({ brand: "Himkiran Tours", logo: "https://ik.imagekit.io/himkirantours/logo.png" }), {
    name: "Himkiran Tours", logo: "https://ik.imagekit.io/himkirantours/logo.png",
  });
});
test("legacy local paths resolve against configured ImageKit; invalid URLs fall back", () => {
  assert.equal(adminBranding({ logo: "/images/logo.png" }, { IMAGEKIT_URL_ENDPOINT: "https://ik.imagekit.io/himkirantours/" }).logo, "https://ik.imagekit.io/himkirantours/images/logo.png");
  assert.equal(adminBranding({ logo: "/images/logo.png" }, {}).logo, "/images/logo.png");
  for (const logo of ["javascript:alert(1)", "//evil.test/logo", "https://user:pass@evil.test/a", "/images/../secret"]) assert.equal(adminBranding({ logo }, {}).logo, "");
});
test("missing settings or failed lookup keeps admin usable", async () => {
  assert.deepEqual(await loadAdminBranding({ content: { getDocument: async () => { throw new Error("failed"); } } }), { name: "Himkiran", logo: "" });
});
