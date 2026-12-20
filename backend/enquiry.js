// backend/enquiry.js
import "./loadEnv.js";
import { randomUUID } from "node:crypto";
import { getRepositories } from "./db/index.js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  adminRecipient,
  isTestMode,
  resolveRecipient,
  sendMail,
} from "./mailer.js";

const MAX_BODY_BYTES = 10_000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT = 5;
const hits = new Map();

const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

function send(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...(status === 413 ? { Connection: "close" } : {}),
  });
  res.end(JSON.stringify(body));
}

function rateLimited(ip) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let rejected = false;
    const chunks = [];
    req.on("data", (chunk) => {
      if (rejected) return; // keep draining so the 413 reply can be delivered
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        rejected = true;
        reject(Object.assign(new Error("Payload too large"), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (rejected) return;
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        reject(Object.assign(new Error("Invalid JSON"), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

async function findTrip(id) {
  if (process.argv.includes("--api-only")) {
    const repo = await getRepositories();
    const row = await repo.packages.findById(id);
    return row?.status === "published" ? row : null;
  }
  try {
    const manifest = JSON.parse(
      await readFile(path.resolve("dist/site-manifest.json"), "utf8"),
    );
    return manifest.records.find(
      (p) => p.key.startsWith("package:") && p.id === id,
    );
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return null;
  }
}

const text = (value, max) =>
  String(value ?? "")
    .trim()
    .slice(0, max);

async function validate(input) {
  const name = text(input.name, 100);
  const phone = text(input.phone, 20);
  const email = text(input.email, 120);
  const travelDate = text(input.travelDate, 10);
  const size = text(input.size, 4);
  const trip = await findTrip(text(input.journey, 60));

  if (name.length < 2) return { error: "Please enter your name." };
  if (!/^\+?[\d\s()-]{7,20}$/.test(phone))
    return { error: "Please enter a valid mobile number." };
  if (!trip) return { error: "Please choose a destination." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { error: "Please enter a valid email address." };
  if (travelDate && !/^\d{4}-\d{2}-\d{2}$/.test(travelDate))
    return { error: "Please enter a valid travel date." };
  if (size && !/^[1-9]\d{0,3}$/.test(size))
    return { error: "Please enter a valid group size." };

  return { data: { name, phone, email, travelDate, size, trip } };
}

function formatDate(iso) {
  if (!iso) return "";
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
}

function rows(d) {
  return [
    ["Name", d.name],
    ["Mobile number", d.phone],
    ["Email", d.email],
    ["Destination", d.trip.name],
    ["Travel date", formatDate(d.travelDate)],
    ["Group size", d.size],
  ].filter(([, value]) => value);
}

function adminMail(d) {
  const list = rows(d);
  return {
    subject: `New enquiry: ${d.trip.name} - ${d.name}`,
    text: [
      "New website enquiry",
      "",
      ...list.map(([k, v]) => `${k}: ${v}`),
    ].join("\n"),
    html: `<div style="font-family:Arial,sans-serif;color:#17372e;max-width:560px">
<h2 style="margin:0 0 12px">New website enquiry</h2>
<table style="border-collapse:collapse;width:100%">${list
      .map(
        ([k, v]) =>
          `<tr><td style="padding:8px 12px;border:1px solid #d8d9cd;background:#f0f1e8;width:38%"><strong>${esc(k)}</strong></td><td style="padding:8px 12px;border:1px solid #d8d9cd">${esc(v)}</td></tr>`,
      )
      .join("")}</table>
<p style="color:#536455;font-size:13px">Please call the customer back on ${esc(d.phone)}.</p>
</div>`,
  };
}

function customerMail(d) {
  const brand = process.env.MAIL_FROM_NAME || "Himkiran";
  return {
    subject: `We received your enquiry about ${d.trip.name}`,
    text: `Hello ${d.name},\n\nThank you for your interest in ${d.trip.name}. Our team will call you back on ${d.phone} soon.\n\nRegards,\n${brand}`,
    html: `<div style="font-family:Arial,sans-serif;color:#17372e;max-width:560px">
<p>Hello ${esc(d.name)},</p>
<p>Thank you for your interest in <strong>${esc(d.trip.name)}</strong>. Our team will call you back on <strong>${esc(d.phone)}</strong> soon.</p>
<p>Regards,<br>${esc(brand)}</p>
</div>`,
  };
}

export async function handleEnquiry(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { ok: false, error: "Method not allowed." });
  }

  const ip =
    String(req.headers["x-forwarded-for"] || "")
      .split(",")[0]
      .trim() ||
    req.socket.remoteAddress ||
    "unknown";
  if (rateLimited(ip)) {
    return send(res, 429, {
      ok: false,
      error: "Too many requests. Please try again in a few minutes.",
    });
  }

  try {
    const input = await readJson(req);

    // Honeypot: real visitors never fill this hidden field.
    if (input.website) return send(res, 200, { ok: true });

    const { data, error } = await validate(input);
    if (error) return send(res, 400, { ok: false, error });

    const repos = await getRepositories();
    const record = {
      id: randomUUID(),
      name: data.name,
      phone: data.phone,
      email: data.email,
      travelDate: data.travelDate,
      size: data.size,
      packageId: data.trip.id,
      packageName: data.trip.name,
      status: "new",
      createdAt: new Date().toISOString(),
    };
    await repos.content.saveCollection("enquiries", [record], {
      keyField: "id",
    });
    try {
      const admin = adminMail(data);
      await sendMail({
        to: adminRecipient(),
        replyTo: data.email || undefined,
        ...admin,
      });
      if (data.email)
        await sendMail({
          to: resolveRecipient(data.email),
          ...customerMail(data),
        });
    } catch (error) {
      console.error(
        "Enquiry stored; email notification failed:",
        error.message,
      );
    }

    if (isTestMode())
      console.log("Enquiry email sent in TEST MODE (to DUMMY_EMAIL).");
    return send(res, 200, { ok: true });
  } catch (error) {
    if (error.status)
      return send(res, error.status, { ok: false, error: error.message });
    console.error("Enquiry email failed:", error.message);
    return send(res, 500, {
      ok: false,
      error:
        "We could not send your enquiry right now. Please try again shortly.",
    });
  }
}
