// backend/security/password.js
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);
const COST = { N: 16384, r: 8, p: 1 };
const KEY_LENGTH = 64;

// Format: scrypt$N$r$p$salt(base64)$hash(base64)
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(String(password), salt, KEY_LENGTH, COST);
  return [
    "scrypt",
    COST.N,
    COST.r,
    COST.p,
    salt.toString("base64"),
    key.toString("base64"),
  ].join("$");
}

export async function verifyPassword(password, stored) {
  try {
    const [algorithm, N, r, p, salt, hash] = String(stored).split("$");
    if (algorithm !== "scrypt") return false;
    const expected = Buffer.from(hash, "base64");
    const actual = await scryptAsync(
      String(password),
      Buffer.from(salt, "base64"),
      expected.length,
      {
        N: Number(N),
        r: Number(r),
        p: Number(p),
      },
    );
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

// Used when the e-mail is unknown, so a login attempt takes the same time either way.
let dummyHash;
export async function dummyVerify(password) {
  dummyHash ||= await hashPassword(randomBytes(12).toString("hex"));
  await verifyPassword(password, dummyHash);
  return false;
}
