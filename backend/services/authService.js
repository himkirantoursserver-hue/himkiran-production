// backend/services/authService.js
import { dummyVerify, verifyPassword } from "../security/password.js";

// Returns the user when the credentials are right, otherwise null.
export async function authenticate(repos, email, password) {
  const user = await repos.users.findByEmail(String(email || ""));
  if (!user || user.role !== "admin") {
    await dummyVerify(password);
    return null;
  }
  return (await verifyPassword(password, user.passwordHash)) ? user : null;
}
