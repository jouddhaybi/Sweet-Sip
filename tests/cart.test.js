const test = require("node:test");
const assert = require("node:assert/strict");
const { Cart } = require("../cart.js");

const crepe = {
  id: 1, name: "Crepe", item_lbp: 0,
  flavors_list: [{ id: 10, name: "Nutella", price: 450000 }, { id: 11, name: "Lotus", price: 360000 }, { id: 12, name: "Cheese", price: 360000 }],
  toppings_list: [{ id: 20, name: "Banana", price: 45000 }, { id: 21, name: "Oreo", price: 90000 }]
};
const waffle = { id: 3, name: "Waffle", item_lbp: 270000, flavors_list: [], toppings_list: [{ id: 30, name: "Cream", price: 0 }] };
const water = { id: 4, name: "Water", item_lbp: 45000, flavors_list: [], toppings_list: [] };
const items = [crepe, waffle, water];

test("the cheapest flavor is picked first (first one when equal)", () => {
  assert.equal(Cart.cheapestFlavor(crepe).id, 11);
});

test("plain items share one line and the count goes up, up to 50", () => {
  let c = [];
  c = Cart.add(c, water, null, []);
  c = Cart.add(c, water, null, []);
  assert.deepEqual(c, [{ p: 4, f: null, t: [], q: 2 }]);
  for (let i = 0; i < 60; i++) c = Cart.add(c, water, null, []);
  assert.equal(c[0].q, 50);
});

test("each flavored or topped one is its own line", () => {
  let c = [];
  c = Cart.add(c, crepe, 11, []);
  c = Cart.add(c, crepe, 11, []);
  c = Cart.add(c, waffle, null, [30]);
  c = Cart.add(c, waffle, null, []);
  assert.equal(c.length, 4);
  assert.ok(c.every((l) => l.q === 1));
});

test("add does not change the old cart", () => {
  const c = [{ p: 4, f: null, t: [], q: 1 }];
  Cart.add(c, water, null, []);
  assert.equal(c[0].q, 1);
});

test("price = item + flavor + toppings, totals add delivery", () => {
  let c = Cart.add([], crepe, 10, [21, 20]);
  c = Cart.add(c, water, null, []);
  c = Cart.add(c, water, null, []);
  const u = Cart.unit(crepe, c[0]);
  assert.equal(u.lbp, 450000 + 45000 + 90000);
  assert.deepEqual(c[0].t, [20, 21]);
  assert.deepEqual(Cart.totals(c, items, 100000), { sub: 585000 + 90000, del: 100000, tot: 775000 });
  assert.deepEqual(Cart.totals([], items, 100000), { sub: 0, del: 0, tot: 0 });
});

test("clean drops removed items, gone flavors and gone toppings", () => {
  const c = [
    { p: 1, f: 10, t: [20, 99], q: 1 },
    { p: 1, f: 77, t: [], q: 1 },
    { p: 1, f: null, t: [], q: 1 },
    { p: 9, f: null, t: [], q: 1 },
    { p: 4, f: null, t: [], q: 0 },
    { p: "x" },
    null,
    { p: 4, f: 5, t: "bad", q: 3.7 }
  ];
  assert.deepEqual(Cart.clean(c, items), [
    { p: 1, f: 10, t: [20], q: 1 },
    { p: 4, f: null, t: [], q: 3 }
  ]);
});

test("payload is what place_order expects", () => {
  let c = Cart.add([], crepe, 11, [20]);
  c = Cart.add(c, water, null, []);
  assert.deepEqual(Cart.payload(c), [
    { product_id: 1, quantity: 1, flavor_id: 11, topping_ids: [20] },
    { product_id: 4, quantity: 1 }
  ]);
});

test("quantity down to 0 removes the line; remove works", () => {
  let c = Cart.add([], water, null, []);
  c = Cart.add(c, crepe, 10, []);
  assert.equal(Cart.changeQty(c, 0, 1)[0].q, 2);
  assert.equal(Cart.changeQty(c, 0, -1).length, 1);
  assert.deepEqual(Cart.remove(c, 0), [{ p: 1, f: 10, t: [], q: 1 }]);
});

test("phone: digits only, 7 to 15", () => {
  assert.equal(Cart.cleanPhone("+961 70-123 456"), "96170123456");
  assert.ok(Cart.validPhone("70 123 456"));
  assert.ok(!Cart.validPhone("12345"));
  assert.ok(!Cart.validPhone("1234567890123456"));
});

test("WhatsApp message uses the saved order number and the database totals", () => {
  let c = Cart.add([], crepe, 11, [20, 21]);
  c = Cart.add(c, water, null, []);
  c = Cart.add(c, water, null, []);
  const L = { neworder: "New order", name: "Name", phone: "Phone", subtotal: "Subtotal", delivery: "Delivery", total: "Total", lbp: "LBP" };
  const msg = Cart.message(c, items, { order_id: 42, subtotal: 585000, delivery_fee: 100000, total: 685000 },
    { name: "Joud", phone: "70123456" }, L, (o) => o.name, 90000);
  assert.equal(msg, [
    "New order #42", "Name: Joud", "Phone: 70123456", "",
    "1 × Crepe (Lotus) + Banana, Oreo — 495,000 LBP",
    "2 × Water — 90,000 LBP", "",
    "Subtotal: 585,000 LBP", "Delivery: 100,000 LBP", "Total: 685,000 LBP ($7.61)"
  ].join("\n"));
});
