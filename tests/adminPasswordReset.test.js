import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRepositories } from "../backend/db/drivers/file/index.js";
import { createUserRepository } from "../backend/db/drivers/mongo/userRepository.js";
import { hashPassword, verifyPassword } from "../backend/security/password.js";
import { createSessionCookie, readSession, sessionMatchesUser } from "../backend/security/session.js";
import { requestPasswordReset, canResetPassword, resetPassword } from "../backend/services/passwordResetService.js";

test("existing admin reset is email restricted, expiring, single-use and invalidates sessions", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "hk-reset-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const repos = await createRepositories({ DB_FILE: path.join(dir, "db.json") });
  const admin = await repos.users.create({ name: "Admin", email: "admin@example.test", role: "admin", passwordHash: await hashPassword("old-password-123") });
  const env = { ADMIN_SEED_EMAIL: "admin@example.test", ADMIN_SEED_NAME: "Admin", ADMIN_RESET_BASE_URL: "https://example.test", MAIL_TEST_MODE: "false" };
  let timestamp = Date.now();
  const sent = [];
  const opts = { env, now: () => timestamp, send: async (message) => sent.push(message) };
  const token = () => new URL(sent.at(-1).text.match(/https:\/\/[^\s]+/)[0]).searchParams.get("token");

  assert.equal(await requestPasswordReset(repos, { ...opts, env: { ...env, ADMIN_SEED_EMAIL: "other@example.test" } }), false);
  assert.equal(sent.length, 0);
  await assert.rejects(requestPasswordReset(repos, { ...opts, env: { ...env, MAIL_TEST_MODE: "true" } }));
  await assert.rejects(requestPasswordReset(repos, { ...opts, env: { ...env, ADMIN_RESET_BASE_URL: "http://example.test" } }));
  assert.equal(await requestPasswordReset(repos, opts), true);
  assert.equal(sent[0].to, admin.email);
  const first = token();
  assert.equal((await repos.users.findById(admin.id)).passwordReset.hash === first, false);
  assert.equal(await canResetPassword(repos, first, opts), true);
  timestamp += 15 * 60 * 1000;
  assert.equal(await canResetPassword(repos, first, opts), false);
  assert.equal(await requestPasswordReset(repos, opts), true);
  const second = token();
  assert.equal(await canResetPassword(repos, first, opts), false);
  assert.equal((await resetPassword(repos, { token: second, password: "short", confirm: "short" }, opts)).ok, false);
  assert.equal((await resetPassword(repos, { token: second, password: "new-password-123", confirm: "different-password" }, opts)).ok, false);
  process.env.SESSION_SECRET = "test-secret-for-session-version-123456789";
  const req = { headers: {}, socket: {} };
  const cookie = createSessionCookie(req, admin.id, admin.passwordHash).split(";")[0];
  const session = readSession({ headers: { cookie } });
  assert.equal(sessionMatchesUser(session, admin), true);
  const attempts = await Promise.all([
    resetPassword(repos, { token: second, password: "new-password-123", confirm: "new-password-123" }, opts),
    resetPassword(repos, { token: second, password: "new-password-123", confirm: "new-password-123" }, opts),
  ]);
  assert.equal(attempts.filter((x) => x.ok).length, 1);
  const changed = await repos.users.findById(admin.id);
  assert.equal(await verifyPassword("new-password-123", changed.passwordHash), true);
  assert.equal(await verifyPassword("old-password-123", changed.passwordHash), false);
  assert.equal(changed.passwordReset, undefined);
  assert.equal(sessionMatchesUser(session, changed), false);
  assert.equal(await canResetPassword(repos, second, opts), false);
  assert.equal(await repos.users.count(), 1);
});

test("Mongo password reset consumption checks admin identity, digest and expiry in one update", async () => {
  const calls = [];
  const users = createUserRepository({ collection: () => ({
    updateOne: async (...args) => { calls.push(args); return { matchedCount: 1 }; },
  }) });
  await users.setPasswordReset("id","admin@example.test","old","digest","2030-01-01");
  await users.consumePasswordReset("id","admin@example.test","digest","new","2029-12-31");
  assert.deepEqual(calls[0][0], { _id: "id", email: "admin@example.test", role: "admin", passwordHash: "old" });
  assert.deepEqual(calls[1][0], { _id: "id", email: "admin@example.test", role: "admin", "passwordReset.hash": "digest", "passwordReset.expiresAt": { $gt: "2029-12-31" } });
  assert.deepEqual(calls[1][1], { $set: { passwordHash: "new" }, $unset: { passwordReset: "" } });
});
