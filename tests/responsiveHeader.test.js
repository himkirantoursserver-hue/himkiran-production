import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import postcss from "postcss";

const source = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("site header and mobile dropdown styles cannot leak into package hero or breadcrumb", () => {
  const css = postcss.parse(source("../src/style.css"));
  const selectors = [];
  css.walkRules((rule) => selectors.push(...rule.selectors));
  for (const selector of [
    "header",
    "nav",
    "nav.open",
    'header nav a[aria-current="page"]',
  ])
    assert.ok(!selectors.includes(selector), `Unscoped selector: ${selector}`);
  assert.ok(selectors.includes(".site-header"));
  assert.ok(selectors.includes("#primary-navigation"));
  assert.ok(selectors.includes("#primary-navigation.open"));
  assert.match(
    source("../src/components/layout/Header.jsx"),
    /<header className="site-header">/,
  );
  assert.match(
    source("../src/pages/PackageDetailPage.jsx"),
    /<nav aria-label="Breadcrumb">/,
  );
});

test("mobile package layout uses a shrinkable single column and wraps long content", () => {
  const css = postcss.parse(source("../src/pages/PackageDetailPage.css"));
  const media = css.nodes.find(
    (node) =>
      node.type === "atrule" &&
      node.name === "media" &&
      node.params === "(max-width: 760px)",
  );
  assert.ok(media);
  const body = media.nodes.find((node) => node.selector === ".hk-package-body");
  assert.ok(
    body.nodes.some(
      (d) => d.prop === "grid-template-columns" && d.value === "minmax(0, 1fr)",
    ),
  );
  const breadcrumb = css.nodes.find(
    (node) => node.selector === ".hk-package-heading nav",
  );
  assert.ok(
    breadcrumb.nodes.some((d) => d.prop === "flex-wrap" && d.value === "wrap"),
  );
});
