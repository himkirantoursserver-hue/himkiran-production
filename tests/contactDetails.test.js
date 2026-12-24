import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contactDetails } from "../src/pages/contactDetails.js";

test("contact page uses only configured independent contact channels", () => {
  assert.deepEqual(contactDetails({}), { details: [], socials: [] });
  assert.deepEqual(contactDetails({ whatsapp: "+91 12345 67890" }).details.map(d => d.id), ["whatsapp"]);
  const { details } = contactDetails({
    phone: "+91 12345 67890", whatsapp: "+91 98765 43210",
    email: "hello@example.com", address: "Haldwani, Uttarakhand",
  });
  assert.deepEqual(details.map(d => d.id), ["phone","whatsapp","email","address"]);
  assert.equal(details[0].href, "tel:+911234567890");
  assert.equal(details[1].href, "https://wa.me/919876543210");
  assert.equal(details[2].href, "mailto:hello@example.com");
  assert.equal(details[3].href, undefined);
  assert.equal(contactDetails({ phone: "invalid1234567890", whatsapp: "abc919876543210", email: "not-an-email", address: " " }).details.length, 0);
});

test("all five social platforms show only valid configured HTTPS links", () => {
  const urls = ["https://instagram.com/example","https://facebook.com/example","https://youtube.com/@example","https://linkedin.com/company/example","https://x.com/example"];
  const { socials } = contactDetails({ socials: [...urls, "http://instagram.com/example","https://instagram.com.evil.example/x"].map(url => ({ url })) });
  assert.deepEqual(socials.map(s => s.id), ["instagram","facebook","youtube","linkedin","x"]);
  assert.deepEqual(socials.map(s => s.url), urls);
  assert.equal(contactDetails({socials: [{url:"https://evil.example"}]}).socials.length, 0);
});

test("contact information disappears when empty, social icons are labelled, callback remains", () => {
  const jsx = readFileSync(new URL("../src/pages/ContactPage.jsx", import.meta.url), "utf8");
  assert.match(jsx, /if \(!details.length && !socials.length\) return null/);
  assert.match(jsx, /<Contact standalone chosen=\{chosen\} select=\{select\}>\s*<ContactInformation settings=\{settings\} \/>\s*<\/Contact>/);
  const form = readFileSync(new URL("../src/components/sections/Contact.jsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/pages/ContactPage.css", import.meta.url), "utf8");
  assert.match(form, /<\/p>\s*\{standalone && children\}\s*<\/div>\s*<form/);
  assert.match(css, /\.contact-information-list\s*\{[^}]*flex-direction: column/);
  assert.match(css, /\.contact-information-socials\s*\{[^}]*justify-content: flex-start/);
  assert.match(jsx, /aria-label=\{social.name\}/);
  assert.match(jsx, /<SocialIcon platform=\{social.id\}/);
  assert.doesNotMatch(jsx, /<h2>Contact details<\/h2>/);
});
