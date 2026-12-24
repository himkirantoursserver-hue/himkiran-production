import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("shared footer omits fixed departure tagline and preserves contacts", () => {
  const footer = readFileSync(new URL("../src/components/layout/Footer.jsx", import.meta.url), "utf8");
  assert.doesNotMatch(footer, /Haldwani departures/);
  assert.match(footer, /className="footerBrand"/);
  assert.match(footer, /configuredSocials\(settings.socials\)/);
  assert.match(footer, /settings.phone/);
  assert.match(footer, /settings.whatsapp/);
});
