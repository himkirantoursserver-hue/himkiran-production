import test from "node:test";
import assert from "node:assert/strict";
import { adminPage, adminPager, withPage } from "../backend/admin/pagination.js";
import { filterEnquiries, enquiryTable } from "../backend/admin/enquiryManagement.js";

const records = Array.from({ length: 26 }, (_, i) => ({ id: i + 1 }));
test("all table pages have ten records and clamp invalid or out-of-range pages", () => {
  assert.equal(adminPage(records).items.length, 10);
  assert.deepEqual(adminPage(records, new URLSearchParams("page=2")).items.map(r => r.id), [11,12,13,14,15,16,17,18,19,20]);
  assert.equal(adminPage(records, new URLSearchParams("page=99")).items.length, 6);
  assert.equal(adminPage(records, new URLSearchParams("page=-1")).page, 1);
  assert.equal(adminPage([], new URLSearchParams("page=5")).start, 0);
});
test("pager displays global range, page links, current page and escaped filters", () => {
  const p = adminPage(records, new URLSearchParams("page=2"));
  const html = adminPager(p, "/admin/content/gallery", { q: "A&B" });
  assert.match(html, /Showing 11–20 of 26 entries/);
  assert.match(html, /aria-current="page">2/);
  assert.match(html, /q=A%26B&amp;page=3/);
  assert.match(html, /Previous/);
  assert.match(html, /Next/);
  assert.equal(withPage("/admin/content/gallery?edit=g1", 2), "/admin/content/gallery?edit=g1&page=2");
  assert.equal(withPage("/admin/content/gallery", new URLSearchParams("page=bad")), "/admin/content/gallery");
});
test("enquiry pagination filters before slicing and keeps filter/page on update forms", () => {
  const rows = Array.from({ length: 25 }, (_, i) => ({ id: String(i), name: "Sample", status: "connected", createdAt: "2026-12-21T00:00:00Z" }));
  const q = new URLSearchParams("q=Sample&status=connected&page=2");
  assert.equal(filterEnquiries(rows, q).rows.length, 10);
  const html = enquiryTable(rows, { csrf: "token" }, q);
  assert.match(html, /Showing 11–20 of 25 entries/);
  assert.match(html, /action="\/admin\/content\/enquiries\?q=Sample&amp;status=connected&amp;from=&amp;to=&amp;page=2"/);
});
