// scripts/test-mail.mjs
// Sends a test email to DUMMY_EMAIL (or to the address you pass) to check your SMTP login.
// Run: npm run mail:test            or      npm run mail:test -- someone@example.com
import "../backend/loadEnv.js";
import { sendMail, verifyMailer } from "../backend/mailer.js";

const to = process.argv[2] || process.env.DUMMY_EMAIL;
if (!to) {
  console.error("Set DUMMY_EMAIL in .env or pass an address as an argument.");
  process.exit(1);
}

try {
  await verifyMailer();
  console.log("SMTP login OK.");
  await sendMail({
    to,
    subject: "Himkiran mailer test",
    text: "If you can read this, the Himkiran mailer works.",
  });
  console.log("Test email sent to " + to);
} catch (error) {
  console.error("Mail test failed: " + error.message);
  process.exit(1);
}
