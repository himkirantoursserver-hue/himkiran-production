import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createApp } from "../backend/app.js";
import { adminAssetUrl, getAdminAsset } from "../backend/admin/assetBundle.js";
import { layout, loginView } from "../backend/admin/views.js";
import { createServer } from "node:http";
import { once } from "node:events";

test("admin layout and login use matching versioned assets", () => {
  const html = layout({
    title: "Dashboard",
    user: { name: "Test" },
    csrf: "test",
    body: "<h1>Dashboard</h1>",
  });
  assert.match(html, /class="admin-shell"/);
  assert.match(html, /class="sidebar"/);
  assert.match(html, /Refresh website/);
  assert.ok(html.includes(adminAssetUrl("admin.css")));
  assert.ok(html.includes(adminAssetUrl("admin.js")));
  assert.ok(loginView().includes(adminAssetUrl("admin.css")));
  assert.match(
    getAdminAsset("admin.css").body.toString(),
    /\.admin-shell\s*\{/,
  );
});

test("admin HTTP assets return expected bytes, version and no-store", async () => {
  const server = createServer(createApp({ serveSite: false }));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const origin = `http://127.0.0.1:${server.address().port}`;
    for (const name of ["admin.css", "admin.js", "ckeditor.js"]) {
      const url = adminAssetUrl(name);
      const res = await fetch(origin + url);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("cache-control"), "no-store");
      assert.equal(res.headers.get("content-type"), getAdminAsset(name).type);
      const bytes = Buffer.from(await res.arrayBuffer());
      const hash = createHash("sha256")
        .update(bytes)
        .digest("hex")
        .slice(0, 16);
      assert.equal(new URL(origin + url).searchParams.get("v"), hash);
      assert.deepEqual(bytes, getAdminAsset(name).body);
    }
    assert.equal(
      (await fetch(origin + "/admin/assets/unknown.js")).status,
      404,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
