import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isSameOrigin } from "../backend/admin/http.js";

const production = { NODE_ENV: "production", ADMIN_RESET_BASE_URL: "https://www.himkirantours.in" };
const req = (headers) => ({ headers });

test("both public origins pass even when LiteSpeed rewrites Host", () => {
  for (const origin of ["https://himkirantours.in", "https://www.himkirantours.in"]) {
    assert.equal(isSameOrigin(req({ origin, host: "127.0.0.1:3000", "x-forwarded-host": "localhost:3000", "sec-fetch-site": "same-origin" }), production), true);
  }
});

test("untrusted, opaque, missing and insecure production origins are rejected", () => {
  for (const origin of ["https://attacker.test", "https://himkirantours.in.attacker.test", "http://himkirantours.in", "null", "https://himkirantours.in/path", undefined]) {
    assert.equal(isSameOrigin(req({ origin, host: "attacker.test", "x-forwarded-host": "attacker.test" }), production), false);
  }
  assert.equal(isSameOrigin(req({ origin: "https://himkirantours.in", "sec-fetch-site": "cross-site" }), production), false);
});

test("trusted referrer fallback and explicit configured production origins", () => {
  assert.equal(isSameOrigin(req({ referer: "https://www.himkirantours.in/admin/login" }), production), true);
  assert.equal(isSameOrigin(req({ origin: "https://admin.example.test" }), { NODE_ENV: "production", ADMIN_ALLOWED_ORIGINS: "https://admin.example.test" }), true);
});

test("direct loopback remains available in development only", () => {
  const local = req({ origin: "http://localhost:4000", host: "localhost:4000" });
  assert.equal(isSameOrigin(local, { NODE_ENV: "development" }), true);
  assert.equal(isSameOrigin(local, production), false);
});

test("recovery pages preserve HTTPS form Origin without exposing token in Referer", async () => {
  const routes = await readFile(new URL("../backend/admin/passwordResetRoutes.js", import.meta.url), "utf8");
  const views = await readFile(new URL("../backend/admin/passwordResetViews.js", import.meta.url), "utf8");
  assert.match(routes, /"Referrer-Policy": "strict-origin"/);
  assert.match(views, /name="referrer" content="strict-origin"/);
});
