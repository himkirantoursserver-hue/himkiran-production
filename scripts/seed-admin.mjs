// scripts/seed-admin.mjs
// Creates the first admin user from ADMIN_SEED_EMAIL / ADMIN_SEED_PASSWORD (.env).
// Run: npm run seed:admin            (creates the user if it does not exist)
//      npm run seed:admin -- --reset-password   (also resets the password of an existing user)
import "../backend/loadEnv.js";
import { closeRepositories, getRepositories } from "../backend/db/index.js";
import { hashPassword } from "../backend/security/password.js";

const email = String(process.env.ADMIN_SEED_EMAIL || "")
  .trim()
  .toLowerCase();
const password = String(process.env.ADMIN_SEED_PASSWORD || "");
const name = String(process.env.ADMIN_SEED_NAME || "Administrator").trim();
const resetPassword = process.argv.includes("--reset-password");

try {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Set a valid ADMIN_SEED_EMAIL in .env");
  }
  if (password.length < 10) {
    throw new Error(
      "Set ADMIN_SEED_PASSWORD in .env (at least 10 characters).",
    );
  }

  const repos = await getRepositories();
  const existing = await repos.users.findByEmail(email);

  if (!existing) {
    await repos.users.create({
      email,
      name,
      passwordHash: await hashPassword(password),
      role: "admin",
    });
    console.log(`Admin created: ${email}`);
  } else if (resetPassword) {
    await repos.users.updatePasswordHash(
      existing.id,
      await hashPassword(password),
    );
    console.log(`Password reset for: ${email}`);
  } else {
    console.log(
      `Admin already exists: ${email} (use --reset-password to change the password)`,
    );
  }
  console.log("Tip: remove ADMIN_SEED_PASSWORD from .env after seeding.");
} catch (error) {
  console.error("Seed admin failed: " + error.message);
  process.exitCode = 1;
} finally {
  await closeRepositories();
}
