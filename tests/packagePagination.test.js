import test from "node:test";
import assert from "node:assert/strict";
import {
  HOME_PAGE_SIZE,
  DESTINATIONS_PAGE_SIZE,
  paginatePackages,
  destinationPagePaths,
  paginationNumbers,
} from "../shared/packagePagination.js";

test("homepage shows four packages per page; destination listing shows twelve", () => {
  const packages = Array.from({ length: 29 }, (_, i) => ({
    id: i,
    category: i % 2 ? "Trekking" : "Pilgrimage",
  }));
  const first = paginatePackages(packages, 1, HOME_PAGE_SIZE);
  assert.deepEqual(
    first.items.map((p) => p.id),
    [0, 1, 2, 3],
  );
  assert.equal(first.pageCount, 8);
  const last = paginatePackages(packages, 8, HOME_PAGE_SIZE);
  assert.equal(last.items.length, 1);
  assert.equal(last.start, 29);
  assert.equal(last.end, 29);
  const second = paginatePackages(packages, 2, DESTINATIONS_PAGE_SIZE);
  assert.equal(second.items.length, 12);
  assert.equal(second.start, 13);
  assert.equal(second.end, 24);
  const filtered = packages.filter((p) => p.category === "Trekking");
  assert.equal(paginatePackages(filtered, 1, HOME_PAGE_SIZE).pageCount, 4);
  assert.equal(
    paginatePackages(filtered, 1, DESTINATIONS_PAGE_SIZE).pageCount,
    2,
  );
  assert.equal(paginatePackages([], 4, HOME_PAGE_SIZE).pageCount, 1);
  assert.equal(paginatePackages([], 4, HOME_PAGE_SIZE).start, 0);
  assert.equal(paginatePackages(packages, 99, DESTINATIONS_PAGE_SIZE).page, 3);
});

test("static destination pages and compact controls scale with package count", () => {
  assert.deepEqual(destinationPagePaths(0), ["/destinations/"]);
  assert.deepEqual(destinationPagePaths(12), ["/destinations/"]);
  assert.deepEqual(destinationPagePaths(25), [
    "/destinations/",
    "/destinations/page/2/",
    "/destinations/page/3/",
  ]);
  assert.deepEqual(paginationNumbers(1, 4), [1, 2, 3, 4]);
  assert.deepEqual(paginationNumbers(5, 20), [
    1,
    "gap-4",
    4,
    5,
    6,
    "gap-20",
    20,
  ]);
});
