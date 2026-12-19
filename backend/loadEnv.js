// backend/loadEnv.js
// Loads .env into process.env (Node 22+). Existing environment variables
// (for example those set in your hosting panel) are never overridden.
import { existsSync } from "node:fs";
import path from "node:path";

const file = path.resolve(process.cwd(), ".env");

if (existsSync(file)) {
  try {
    process.loadEnvFile(file);
  } catch (error) {
    console.error("Could not read .env:", error.message);
  }
}
