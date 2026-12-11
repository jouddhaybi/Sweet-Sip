// The menu has the Sugar Crumbles home-screen icon (iPhone and Android).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");

test("menu has the home-screen icon and a manifest that opens /menu", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(html, /<link rel="apple-touch-icon" href="\/images\/icon-180.png" \/>/);
  assert.match(html, /<link rel="manifest" href="\/manifest.webmanifest" \/>/);
  const m = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8"));
  assert.equal(m.start_url, "/menu");
  for (const i of m.icons) assert.ok(fs.existsSync(path.join(root, i.src.slice(1))), i.src);
});
