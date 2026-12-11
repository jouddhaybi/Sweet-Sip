// Tests for turning database rows into menu items, and the "From" price.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { MenuData, DB } = require("../menu-data.js");

const data = {
  settings: { whatsapp: "96170028357", exchange_rate: 90000, delivery_fee: 50000 },
  categories: [
    { id: 2, name: "Drinks", name_ar: "مشروبات", sort_order: 2 },
    { id: 1, name: "Sweets", name_ar: "حلويات", sort_order: 1 }
  ],
  products: [
    { id: 10, category_id: 1, name: "Crepe", name_ar: "كريب", price: 0, sort_order: 1, image_url: "https://drive.google.com/file/d/abc/view",
      flavors: [{ name: "Nutella", price: 360000 }, { name: "Normal", price: 315000 }], toppings: [{ name: "Banana", price: 45000 }] },
    { id: 11, category_id: 1, name: "Waffle", price: 315000, sort_order: 2, flavors: [], toppings: [] },
    { id: 12, category_id: 2, name: "Iced latte", price: 270000, sort_order: 1, flavors: [], toppings: [] },
    { id: 13, category_id: 1, name: "Pancakes", price: 45000, sort_order: 3, flavors: [{ name: "Pistachio", price: 405000 }], toppings: [] },
    { id: 14, category_id: 99, name: "In a hidden category", price: 1000, sort_order: 1, flavors: [], toppings: [] }
  ]
};

test("uses the public key only", () => {
  assert.match(DB.key, /^sb_publishable_/);
  assert.doesNotMatch(DB.key, /secret/);
});

test("simple item: its own price, no From", () => {
  assert.deepEqual(MenuData.startPrice(data.products[1]), { lbp: 315000, from: false });
});

test("item with flavors: From item price + cheapest flavor", () => {
  assert.deepEqual(MenuData.startPrice(data.products[0]), { lbp: 315000, from: true });
  assert.deepEqual(MenuData.startPrice(data.products[3]), { lbp: 450000, from: true });
});

test("$ = LBP / rate, 2 decimals; no rate means no $", () => {
  assert.equal(MenuData.toUsd(315000, 90000), 3.5);
  assert.equal(MenuData.toUsd(100000, 90000), 1.11);
  assert.equal(MenuData.toUsd(315000, 0), null);
});

test("items follow category order, then product order", () => {
  const items = MenuData.toItems(data);
  const sorted = items.slice().sort((a, b) => Number(a.order) - Number(b.order)).map((i) => i.name);
  assert.deepEqual(sorted, ["Crepe", "Waffle", "Pancakes", "Iced latte"]);
});

test("products in a hidden or missing category are left out", () => {
  assert.equal(MenuData.toItems(data).some((i) => i.name === "In a hidden category"), false);
});

test("items carry names, Arabic, photo and prices for the page", () => {
  const crepe = MenuData.toItems(data)[0];
  assert.equal(crepe.category, "Sweets");
  assert.equal(crepe.category_ar, "حلويات");
  assert.equal(crepe.name_ar, "كريب");
  assert.equal(crepe.image, "https://drive.google.com/file/d/abc/view");
  assert.equal(crepe.price_lbp, "315000");
  assert.equal(crepe.price_usd, "3.5");
  assert.equal(crepe.from, true);
  assert.equal(crepe.flavors_list.length, 2);
  assert.equal(crepe.toppings_list.length, 1);
});

test("empty menu gives no items", () => {
  assert.deepEqual(MenuData.toItems({ settings: {}, categories: [], products: [] }), []);
});

// ---------- link to the loyalty card (step 8) ----------
test("card link: shown only when the card is on and has an https address", () => {
  assert.equal(MenuData.cardLink({ loyalty_on: true, card_url: "https://card.example.com" }), "https://card.example.com/");
  assert.equal(MenuData.cardLink({ loyalty_on: true, card_url: "https://card.example.com/" }), "https://card.example.com/");
  assert.equal(MenuData.cardLink({ loyalty_on: false, card_url: "https://card.example.com" }), "");
  assert.equal(MenuData.cardLink({ loyalty_on: true, card_url: null }), "");
  assert.equal(MenuData.cardLink({ loyalty_on: true, card_url: "javascript:alert(1)" }), "");
  assert.equal(MenuData.cardLink(null), "");
});

test("card link carries the saved phone and name so the card opens by itself", () => {
  const base = "https://card.example.com/";
  assert.equal(MenuData.cardHref(base, { name: "Rana", phone: "70 123 456" }), base + "#phone=70123456&name=Rana");
  assert.equal(MenuData.cardHref(base, { name: " Rana  Haddad ", phone: "+961 70-123-456" }), base + "#phone=96170123456&name=Rana%20Haddad");
  assert.equal(MenuData.cardHref(base, { name: "رنا & co", phone: "70123456" }), base + "#phone=70123456&name=" + encodeURIComponent("رنا & co"));
  assert.equal(MenuData.cardHref(base, { name: "", phone: "70123456" }), base + "#phone=70123456");
  assert.equal(MenuData.cardHref(base, { name: "Rana", phone: "123" }), base, "no valid phone: plain link");
  assert.equal(MenuData.cardHref(base, null), base);
  assert.equal(MenuData.cardHref("", { name: "Rana", phone: "70123456" }), "", "card off: no link");
});
