/* Reads this business's menu from its database (Supabase).
   The key below is the PUBLIC one: it can only read the active menu and settings.
   Each business has its own database, so only these two lines change per business. */
var DB = {
  url: "https://srzyparhlmhqwbdwzeyq.supabase.co",
  key: "sb_publishable_ZQPKImnWMVnlWaXIrkdvDw_0iu2e5Cl"
};

var MenuData = (function () {
  function get(path) {
    return fetch(DB.url + "/rest/v1/" + path, {
      headers: { apikey: DB.key },
      cache: "no-store"
    }).then(function (r) {
      if (!r.ok) throw new Error("db " + r.status);
      return r.json();
    });
  }

  // Everything the menu needs, in one go. The database only returns active rows.
  function fetchMenu() {
    return Promise.all([
      get("settings?select=business_name,business_name_ar,whatsapp,exchange_rate,delivery_fee,currency,second_currency,orders_on,loyalty_on,card_url&id=eq.1"),
      get("categories?select=id,name,name_ar,sort_order&order=sort_order.asc,id.asc"),
      get(
        "products?select=id,category_id,name,name_ar,description,description_ar,price,image_url,sort_order," +
          "flavors:product_flavors(id,name,name_ar,price,sort_order)," +
          "toppings:product_toppings(id,name,name_ar,price,sort_order)" +
          "&order=sort_order.asc,id.asc&flavors.order=sort_order.asc,id.asc&toppings.order=sort_order.asc,id.asc"
      )
    ]).then(function (r) {
      return { settings: r[0][0] || {}, categories: r[1], products: r[2] };
    });
  }

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  // The lowest price a customer can pay for one: item price + cheapest flavor.
  // Items with flavors are shown as "From" that price.
  function startPrice(p) {
    var fl = p.flavors || [];
    if (!fl.length) return { lbp: n(p.price), from: false };
    var min = Math.min.apply(null, fl.map(function (f) { return n(f.price); }));
    return { lbp: n(p.price) + min, from: true };
  }

  // $ shown = LBP / rate, to 2 decimals. No rate = no $.
  function toUsd(lbp, rate) {
    rate = n(rate);
    if (!rate) return null;
    return Math.round((n(lbp) / rate) * 100) / 100;
  }

  // Turn database rows into the item objects the menu page draws.
  // Products whose category is hidden (or missing) are left out.
  function toItems(data) {
    var rate = n(data.settings && data.settings.exchange_rate);
    var cats = {};
    (data.categories || [])
      .slice()
      .sort(function (a, b) { return n(a.sort_order) - n(b.sort_order) || a.id - b.id; })
      .forEach(function (c, i) {
      cats[c.id] = { c: c, i: i };
    });
    var out = [];
    (data.products || []).forEach(function (p, k) {
      var cat = cats[p.category_id];
      if (!cat) return;
      var sp = startPrice(p);
      out.push({
        _k: k,
        _db: true,
        id: p.id,
        category: cat.c.name,
        category_ar: cat.c.name_ar || "",
        name: p.name,
        name_ar: p.name_ar || "",
        description: p.description || "",
        description_ar: p.description_ar || "",
        image: p.image_url || "",
        order: String(cat.i * 100000 + n(p.sort_order)),
        item_lbp: n(p.price),
        price_lbp: String(sp.lbp),
        price_usd: rate ? String(toUsd(sp.lbp, rate)) : "",
        from: sp.from,
        flavors_list: p.flavors || [],
        toppings_list: p.toppings || []
      });
    });
    return out;
  }

  // Save the order in the database. The database works out every price itself.
  // Resolves to { order_id, subtotal, delivery_fee, total, currency }.
  // Rejects with an Error whose .db is true when the database refused the order
  // (its message says why), and false when the network failed.
  function placeOrder(name, phone, items) {
    return fetch(DB.url + "/rest/v1/rpc/place_order", {
      method: "POST",
      headers: { apikey: DB.key, "Content-Type": "application/json" },
      body: JSON.stringify({ p_name: name, p_phone: phone, p_items: items }),
      cache: "no-store"
    }).then(
      function (r) {
        return r.text().then(function (t) {
          var body = null;
          try { body = t ? JSON.parse(t) : null; } catch (e) {}
          if (r.ok && body && body.order_id) return body;
          var err = new Error((body && body.message) || "db " + r.status);
          err.db = !!(body && body.message) && r.status < 500;
          throw err;
        });
      },
      function () {
        var err = new Error("network");
        err.db = false;
        throw err;
      }
    );
  }

  // Link to this business's loyalty card, or "" when the card is off or has
  // no address. Only full https:// addresses are used.
  function cardLink(st) {
    if (!st || st.loyalty_on === false) return "";
    var u = String(st.card_url || "").trim();
    return /^https:\/\/[^\s"'<>]+$/i.test(u) ? u.replace(/\/+$/, "") + "/" : "";
  }

  // The card link with the customer's saved phone and name after "#", so the
  // card opens with no typing. Without a valid saved phone the link stays plain.
  // After "#" so it never reaches a server log.
  function cardHref(base, me) {
    if (!base) return "";
    var phone = String((me && me.phone) || "").replace(/\D/g, "");
    if (phone.length < 7 || phone.length > 15) return base;
    var name = String((me && me.name) || "").replace(/\s+/g, " ").trim().slice(0, 80);
    return base + "#phone=" + phone + (name ? "&name=" + encodeURIComponent(name) : "");
  }

  return { fetchMenu: fetchMenu, toItems: toItems, startPrice: startPrice, toUsd: toUsd, placeOrder: placeOrder, cardLink: cardLink, cardHref: cardHref };
})();

if (typeof module !== "undefined") module.exports = { MenuData: MenuData, DB: DB };
