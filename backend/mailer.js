// backend/mailer.js
import "./loadEnv.js";
import nodemailer from "nodemailer";

let transporter;

function credentials() {
  const user = String(process.env.MAIL_USER || "").trim();
  // Gmail shows app passwords in groups of four; the spaces are not part of it.
  const pass = String(process.env.MAIL_PASS || "").replace(/\s+/g, "");
  if (!user || !pass) {
    throw new Error("MAIL_USER and MAIL_PASS must be set in the environment.");
  }
  return { user, pass };
}

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: "gmail",
      auth: credentials(),
    });
  }
  return transporter;
}

export const isTestMode = () =>
  String(process.env.MAIL_TEST_MODE || "").toLowerCase() === "true";

// In test mode every message is redirected to DUMMY_EMAIL so that real
// customers and the real admin inbox never receive test traffic.
export function resolveRecipient(realAddress) {
  if (isTestMode()) {
    const dummy = String(process.env.DUMMY_EMAIL || "").trim();
    if (!dummy)
      throw new Error("MAIL_TEST_MODE is on but DUMMY_EMAIL is empty.");
    return dummy;
  }
  return realAddress;
}

export function adminRecipient() {
  const admin =
    String(process.env.ADMIN_NOTIFICATION_EMAIL || "").trim() ||
    String(process.env.MAIL_USER || "").trim();
  return resolveRecipient(admin);
}

export async function verifyMailer() {
  await getTransporter().verify();
}

export async function sendMail({ to, subject, text, html, replyTo }) {
  const { user } = credentials();
  return getTransporter().sendMail({
    from: { name: process.env.MAIL_FROM_NAME || "Himkiran", address: user },
    to,
    replyTo,
    subject,
    text,
    html,
  });
}
