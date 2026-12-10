/* Cart maths, kept apart from the page so it can be tested.
   A cart line is { p: product id, f: flavor id or null, t: [topping ids], q: quantity }.
   Items with flavors are always their own line with q = 1 (each one has its own
   flavor and toppings). Plain items share one line and q goes up. All money is LBP. */
var Cart = (function () {
  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }
  function byId(list, id) {
    for (var i = 0; i < (list || []).length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function hasFlavors(item) {
    return !!(item && item.flavors_list && item.flavors_list.length);
  }
  function hasToppings(item) {
    return !!(item && item.toppings_list && item.toppings_list.length);
  }
  // The flavor picked first in the pop-up: the cheapest (first one if equal).
  function cheapestFlavor(item) {
    var best = null;
    (item.flavors_list || []).forEach(function (f) {
      if (!best || n(f.price) < n(best.price)) best = f;
    });
    return best;
  }

  // Add one to the cart. Returns the new cart (does not change the old one).
  function add(cart, item, flavorId, toppingIds) {
    var out = cart.slice();
    var t = (toppingIds || []).slice().sort(function (a, b) { return a - b; });
    if (hasFlavors(item) || t.length) {
      out.push({ p: item.id, f: flavorId == null ? null : flavorId, t: t, q: 1 });
      return out;
    }
    for (var i = 0; i < out.length; i++) {
      if (out[i].p === item.id && out[i].f == null && !out[i].t.length) {
        out[i] = { p: out[i].p, f: null, t: [], q: Math.min(50, out[i].q + 1) };
        return out;
      }
    }
    out.push({ p: item.id, f: null, t: [], q: 1 });
    return out;
  }

  // Match the cart to the menu as it is now: drop anything that was removed or
  // hidden, a flavored line whose flavor is gone, and toppings that are gone.
  function clean(cart, items) {
    var out = [];
    (cart || []).forEach(function (l) {
      if (!l || typeof l.p !== "number" || !(l.q >= 1)) return;
      var it = byId(items, l.p);
      if (!it) return;
      var f = null;
      if (hasFlavors(it)) {
        f = byId(it.flavors_list, l.f);
        if (!f) return;
      }
      var t = (Array.isArray(l.t) ? l.t : []).filter(function (id) {
        return byId(it.toppings_list, id);
      });
      out.push({ p: l.p, f: f ? f.id : null, t: t, q: Math.min(50, Math.floor(l.q)) });
    });
    return out;
  }

  // Price of one unit of a line, and what it is made of.
  function unit(item, line) {
    var f = line.f != null ? byId(item.flavors_list, line.f) : null;
    var tops = (line.t || []).map(function (id) { return byId(item.toppings_list, id); }).filter(Boolean);
    var lbp = n(item.item_lbp) + (f ? n(f.price) : 0);
    tops.forEach(function (t) { lbp += n(t.price); });
    return { lbp: lbp, flavor: f, toppings: tops };
  }

  function lines(cart, items) {
    return cart.map(function (l, i) {
      var it = byId(items, l.p);
      var u = unit(it, l);
      return { i: i, item: it, q: l.q, unit: u.lbp, flavor: u.flavor, toppings: u.toppings, total: u.lbp * l.q };
    });
  }

  function totals(cart, items, deliveryFee) {
    var sub = 0;
    lines(cart, items).forEach(function (x) { sub += x.total; });
    var del = cart.length ? n(deliveryFee) : 0;
    return { sub: sub, del: del, tot: sub + del };
  }

  // What the database's place_order needs.
  function payload(cart) {
    return cart.map(function (l) {
      var o = { product_id: l.p, quantity: l.q };
      if (l.f != null) o.flavor_id = l.f;
      if (l.t.length) o.topping_ids = l.t.slice();
      return o;
    });
  }

  function changeQty(cart, index, delta) {
    var out = cart.slice();
    var l = out[index];
    if (!l) return out;
    var q = l.q + delta;
    if (q < 1) out.splice(index, 1);
    else out[index] = { p: l.p, f: l.f, t: l.t.slice(), q: Math.min(50, q) };
    return out;
  }

  function remove(cart, index) {
    var out = cart.slice();
    out.splice(index, 1);
    return out;
  }

  // Lebanese and international numbers: keep the digits, 7 to 15 of them.
  function cleanPhone(s) {
    return String(s || "").replace(/\D/g, "");
  }
  function validPhone(s) {
    var d = cleanPhone(s);
    return d.length >= 7 && d.length <= 15;
  }

  // The WhatsApp message. Money in the message comes from the database's answer
  // (order), so the shop sees exactly what was saved.
  // L: labels { neworder, name, phone, subtotal, delivery, total, lbp }
  // nm(obj) picks the name in the customer's language.
  function message(cart, items, order, customer, L, nm, rate) {
    function lbp(v) { return Math.round(n(v)).toLocaleString("en-US") + " " + L.lbp; }
    var a = [L.neworder + " #" + order.order_id, L.name + ": " + customer.name, L.phone + ": " + customer.phone, ""];
    lines(cart, items).forEach(function (x) {
      var s = x.q + " × " + nm(x.item);
      if (x.flavor) s += " (" + nm(x.flavor) + ")";
      if (x.toppings.length) s += " + " + x.toppings.map(nm).join(", ");
      a.push(s + " — " + lbp(x.total));
    });
    a.push("");
    a.push(L.subtotal + ": " + lbp(order.subtotal));
    a.push(L.delivery + ": " + lbp(order.delivery_fee));
    var usd = n(rate) ? " ($" + (Math.round((n(order.total) / n(rate)) * 100) / 100).toFixed(2) + ")" : "";
    a.push(L.total + ": " + lbp(order.total) + usd);
    return a.join("\n");
  }

  return {
    message: message,
    add: add, clean: clean, unit: unit, lines: lines, totals: totals, payload: payload,
    changeQty: changeQty, remove: remove, hasFlavors: hasFlavors, hasToppings: hasToppings,
    cheapestFlavor: cheapestFlavor, cleanPhone: cleanPhone, validPhone: validPhone
  };
})();

if (typeof module !== "undefined") module.exports = { Cart: Cart };
