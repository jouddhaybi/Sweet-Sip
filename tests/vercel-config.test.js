// The printed Sugar Crumbles QR code points to the menu site's root.
// The root must open the landing page, and the menu itself lives at /menu.
const test = require("node:test");
const assert = require("node:assert");
const cfg = require("../vercel.json");

test("root redirects to the landing page (printed QR keeps working)", () => {
  const r = cfg.redirects.find((x) => x.source === "/");
  assert.ok(r);
  assert.strictEqual(r.destination, "https://sugarcrumblesloyaltycard.vercel.app/start");
  assert.strictEqual(r.permanent, false);
});

test("/menu serves the menu page and is not redirected", () => {
  const w = cfg.rewrites.find((x) => x.source === "/menu");
  assert.strictEqual(w.destination, "/index.html");
  assert.ok(!cfg.redirects.some((x) => x.source === "/menu"));
});
