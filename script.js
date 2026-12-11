/* ===== SETTINGS ===== */
var CONFIG = {
  // Step 3: products, WhatsApp, rate and delivery fee now come from the database
  // (menu-data.js). The values below are only used until it answers.
  ordering: true, // turned off when the owner switches online orders off (settings.orders_on)
  whatsapp: "96170028357", // shop WhatsApp number with country code, no + or spaces, e.g. "96170123456"
  lbpRate: 90000, // e.g. 89500. Used only when a row has no price_lbp. 0 = don't auto-convert
  deliveryFeeLbp: 50000, // delivery fee in LBP added to every order
  refreshSeconds: 120 // how often the page checks the menu for changes (0 = only on load)
};
/* ==================== */
var UI = {
  en: {
    tag: "Enjoy life, it’s delicious",
    love: "made with love",
    follow: "Follow us",
    myCard: "My loyalty card",
    toggle: "عربي",
    loading: "Loading menu…",
    empty: "The menu is being updated. Please check back soon.",
    error: "Could not load the menu. Check your connection and try again.",
    retry: "Try again",
    lbp: "LBP",
    from: "From",
    add: "Add to cart",
    added: "Added ✓",
    cart: "Your cart",
    cartEmpty: "Your cart is empty",
    subtotal: "Subtotal",
    delivery: "Delivery",
    total: "Total",
    checkout: "Checkout",
    back: "Back",
    remove: "Remove",
    close: "Close",
    neworder: "New order",
    openCart: "Open cart",
    qtyUp: "Increase",
    qtyDown: "Decrease",
    tpPick: "Add toppings",
    optional: "(optional)",
    pickFlavor: "Choose a flavor",
    next: "Next",
    skip: "No toppings",
    yourName: "Name",
    yourPhone: "Phone",
    sendOrder: "Send order",
    sending: "Sending…",
    needName: "Please enter your name.",
    needPhone: "Please enter a valid phone number.",
    sendFailed: "Your order could not be sent. Check your connection and try again.",
    ordersOff: "Online orders are closed right now.",
    cartChanged: "Something in your cart is no longer available. Please check your cart.",
    sent: "Order sent",
    orderNo: "Order",
    sentText: "We got your order. WhatsApp should open now so you can send it to us.",
    openWa: "Open WhatsApp"
  },
  ar: {
    tag: "استمتع بالحياة، فهي لذيذة",
    love: "صُنع بحب",
    follow: "تابعنا",
    myCard: "بطاقة الولاء",
    toggle: "English",
    loading: "جارٍ تحميل القائمة…",
    empty: "يتم تحديث القائمة. يرجى المحاولة لاحقًا.",
    error: "تعذّر تحميل القائمة. تحقق من اتصالك وحاول مرة أخرى.",
    retry: "حاول مرة أخرى",
    lbp: "ل.ل",
    from: "ابتداءً من",
    add: "أضف إلى السلة",
    added: "تمت الإضافة ✓",
    cart: "سلّتك",
    cartEmpty: "سلّتك فارغة",
    subtotal: "المجموع الفرعي",
    delivery: "التوصيل",
    total: "المجموع",
    checkout: "إتمام الطلب",
    back: "رجوع",
    remove: "حذف",
    close: "إغلاق",
    neworder: "طلب جديد",
    openCart: "فتح السلة",
    qtyUp: "زيادة",
    qtyDown: "إنقاص",
    tpPick: "أضف إضافات",
    optional: "(اختياري)",
    pickFlavor: "اختر النكهة",
    next: "التالي",
    skip: "بدون إضافات",
    yourName: "الاسم",
    yourPhone: "رقم الهاتف",
    sendOrder: "أرسل الطلب",
    sending: "جارٍ الإرسال…",
    needName: "يرجى إدخال اسمك.",
    needPhone: "يرجى إدخال رقم هاتف صحيح.",
    sendFailed: "تعذّر إرسال طلبك. تحقق من اتصالك وحاول مرة أخرى.",
    ordersOff: "الطلبات عبر الإنترنت مغلقة حاليًا.",
    cartChanged: "أحد المنتجات في سلّتك لم يعد متوفرًا. يرجى مراجعة السلة.",
    sent: "تم إرسال الطلب",
    orderNo: "طلب",
    sentText: "وصلنا طلبك. سيفتح واتساب الآن لترسله لنا.",
    openWa: "افتح واتساب"
  }
};
var lang = "en",
  items = null,
  lastRaw = "",
  io = null;
try {
  lang =
    localStorage.getItem("sg-lang") ||
    (/^ar/i.test(navigator.language) ? "ar" : "en");
} catch (e) {}
var tabs = document.getElementById("tabs"),
  menu = document.getElementById("menu");
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function(c) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c];
  });
}
function tr(o, f) {
  return lang === "ar" && o[f + "_ar"] ? o[f + "_ar"] : o[f] || "";
}
function num(s) {
  var n = parseFloat(String(s).replace(/,/g, ""));
  return isNaN(n) ? null : n;
}
function prices(o) {
  var u = num(o.price_usd),
    l = num(o.price_lbp),
    h = o.from ? '<span class="from">' + esc(UI[lang].from) + "</span>" : "";
  if (l == null && u != null && CONFIG.lbpRate)
    l = Math.round(u * CONFIG.lbpRate / 1000) * 1000;
  if (u != null)
    h +=
      '<span class="usd" dir="ltr">$' +
      esc(o._db ? u.toFixed(2) : u % 1 ? u.toFixed(2) : u) +
      "</span>";
  else if (o.price_usd)
    h += '<span class="usd">' + esc(o.price_usd) + "</span>";
  if (l != null)
    h +=
      '<span class="lbp" dir="ltr">' +
      l.toLocaleString("en-US") +
      " " +
      UI[lang].lbp +
      "</span>";
  return h;
}
function imgUrl(u) {
  if (!u) return "";
  var m =
    u.match(/drive\.google\.com\/file\/d\/([^\/?]+)/) ||
    u.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([^&#]+)/);
  return m ? "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w400" : u;
}
/* ===== Cart, pop-ups and checkout (step 4) =====
   The cart keeps product / flavor / topping ids (see cart.js). Prices are LBP,
   with $ = LBP / rate shown beside them. An order goes to WhatsApp only after
   the database has saved it. */
var CART_KEY = "sg-cart2",
  ME_KEY = "sg-me",
  cart = [],
  cartView = "cart", // cart | checkout | sending | failed | done
  failMsg = "",
  lastOrder = null,
  me = { name: "", phone: "" };
try {
  localStorage.removeItem("sg-cart"); // old cart from the Google Sheet menu
  var saved = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
  if (Array.isArray(saved)) cart = saved;
  var m0 = JSON.parse(localStorage.getItem(ME_KEY) || "null");
  if (m0 && typeof m0.name === "string" && typeof m0.phone === "string") me = m0;
} catch (e) {}
var fab = document.getElementById("cartfab"),
  badge = document.getElementById("badge"),
  sheet = document.getElementById("sheet"),
  cartbody = document.getElementById("cartbody"),
  cartfoot = document.getElementById("cartfoot"),
  closeBtn = document.getElementById("cartclose");
function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch (e) {}
}
function itemById(id) {
  return (items || []).filter(function(o) {
    return o.id === id;
  })[0];
}
function canOrder() {
  return !!(CONFIG.whatsapp && CONFIG.ordering);
}
/* ---- money ---- */
function money(n) {
  return Math.round(n).toLocaleString("en-US") + " " + UI[lang].lbp;
}
function usd(n) {
  return CONFIG.lbpRate ? "$" + (Math.round((n / CONFIG.lbpRate) * 100) / 100).toFixed(2) : "";
}
// "$3.33 · 300,000 LBP"
function both(n) {
  var u = usd(n);
  return (u ? "<b>" + u + "</b> · " : "") + esc(money(n));
}
function nm(o) {
  return tr(o, "name");
}
function cartBtn(o) {
  if (!canOrder()) return "";
  return '<button class="add" type="button" data-id="' + o.id + '">' + esc(UI[lang].add) + "</button>";
}
function flash(b) {
  if (!b || !b.classList || !b.classList.contains("add")) return;
  b.textContent = UI[lang].added;
  b.classList.add("ok");
  setTimeout(function() {
    b.textContent = UI[lang].add;
    b.classList.remove("ok");
  }, 1000);
}
function addToCart(o, flavorId, toppingIds, b) {
  cart = Cart.add(cart, o, flavorId, toppingIds);
  saveCart();
  cartRefresh();
  flash(b);
}
function row(label, val, cls) {
  return '<div class="sum ' + (cls || "") + '"><span>' + esc(label) + '</span><span dir="ltr">' + val + "</span></div>";
}
function sums(t) {
  return row(UI[lang].subtotal, both(t.sub)) + row(UI[lang].delivery, both(t.del)) + row(UI[lang].total, both(t.tot), "tot");
}
function lineText(x) {
  var s = [];
  if (x.flavor) s.push(nm(x.flavor));
  if (x.toppings.length) s.push("+ " + x.toppings.map(nm).join(lang === "ar" ? "، " : ", "));
  return s.join(" ");
}
function renderCart() {
  var u = UI[lang],
    h = "",
    f = "";
  closeBtn.setAttribute("aria-label", u.close);
  if (!items) {
    document.getElementById("cart-title").textContent = u.cart;
    cartbody.innerHTML = '<div class="msg">' + esc(u.loading) + "</div>";
    cartfoot.innerHTML = "";
    return;
  }
  if (cartView === "done" && lastOrder) {
    document.getElementById("cart-title").textContent = u.sent;
    cartbody.innerHTML =
      '<div class="done"><div class="tick" aria-hidden="true">✓</div><p><b>' + esc(u.orderNo) + " #" + lastOrder.id + "</b></p><p>" + esc(u.sentText) + "</p></div>";
    cartfoot.innerHTML =
      '<a class="btn go" href="' + esc(lastOrder.url) + '" target="_blank" rel="noopener">' + esc(u.openWa) + "</a>" +
      '<button class="btn sec" type="button" data-act="close">' + esc(u.close) + "</button>";
    return;
  }
  var lines = Cart.lines(cart, items);
  if (!lines.length) {
    cartView = "cart";
    document.getElementById("cart-title").textContent = u.cart;
    cartbody.innerHTML = '<div class="msg">' + esc(u.cartEmpty) + "</div>";
    cartfoot.innerHTML = "";
    return;
  }
  var t = Cart.totals(cart, items, CONFIG.deliveryFeeLbp);
  if (cartView === "cart") {
    document.getElementById("cart-title").textContent = u.cart;
    lines.forEach(function(x) {
      var extra = lineText(x);
      h +=
        '<div class="crow"><div class="cn"><b>' + esc(nm(x.item)) + "</b>" +
        (extra ? '<span class="tops">' + esc(extra) + "</span>" : "") +
        '<span dir="ltr">' + esc(money(x.unit)) + "</span></div>" +
        '<button class="rm" type="button" data-act="rm" data-i="' + x.i + '" aria-label="' + esc(u.remove) + '">×</button>' +
        '<div class="qty"><button type="button" data-act="dec" data-i="' + x.i + '" aria-label="' + esc(u.qtyDown) + '">−</button><span>' + x.q +
        '</span><button type="button" data-act="inc" data-i="' + x.i + '" aria-label="' + esc(u.qtyUp) + '">+</button></div>' +
        '<div class="cl" dir="ltr">' + esc(money(x.total)) + "</div></div>";
    });
    h += "<hr>" + sums(t);
    f = '<button class="btn pri" type="button" data-act="checkout">' + esc(u.checkout) + "</button>";
  } else {
    document.getElementById("cart-title").textContent = u.checkout;
    lines.forEach(function(x) {
      var extra = lineText(x);
      h += '<div class="rl"><span>' + x.q + " × " + esc(nm(x.item)) +
        (extra ? '<small class="rtops">' + esc(extra) + "</small>" : "") +
        '</span><span dir="ltr">' + esc(money(x.total)) + "</span></div>";
    });
    h += "<hr>" + sums(t);
    var busy = cartView === "sending";
    h +=
      '<form class="who" id="who" novalidate>' +
      '<label>' + esc(u.yourName) + '<input id="who-name" name="name" autocomplete="name" maxlength="80" value="' + esc(me.name) + '"' + (busy ? " disabled" : "") + "></label>" +
      '<label>' + esc(u.yourPhone) + '<input id="who-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" dir="ltr" placeholder="70 123 456" value="' + esc(me.phone) + '"' + (busy ? " disabled" : "") + "></label>" +
      "</form>";
    f = '<p class="ferr" id="who-err" role="alert">' + esc(cartView === "failed" ? failMsg : "") + "</p>";
    f += cartView === "failed"
      ? '<button class="btn pri" type="button" data-act="send">' + esc(u.retry) + "</button>"
      : '<button class="btn pri" type="button" data-act="send"' + (busy ? " disabled" : "") + ">" + esc(busy ? u.sending : u.sendOrder) + "</button>";
    if (!busy) f += '<button class="btn sec" type="button" data-act="back">' + esc(u.back) + "</button>";
  }
  cartbody.innerHTML = h;
  cartfoot.innerHTML = f;
}
function cartRefresh() {
  if (items) {
    var c = Cart.clean(cart, items);
    if (JSON.stringify(c) !== JSON.stringify(cart)) {
      cart = c;
      saveCart();
    }
  }
  var n = cart.reduce(function(a, x) {
    return a + x.q;
  }, 0);
  badge.textContent = n;
  badge.hidden = !n;
  fab.hidden = !canOrder();
  fab.setAttribute("aria-label", UI[lang].openCart);
  if (!sheet.hidden && cartView !== "sending") {
    keepForm();
    renderCart();
  }
  if (!tp.hidden) renderTp();
}
function keepForm() {
  var a = document.getElementById("who-name"),
    b = document.getElementById("who-phone");
  if (a) me.name = a.value;
  if (b) me.phone = b.value;
}
function openCart() {
  if (cartView !== "done") cartView = "cart";
  renderCart();
  sheet.hidden = false;
  document.body.classList.add("lock");
  closeBtn.focus();
}
function closeCart() {
  if (cartView === "sending") return;
  keepForm();
  sheet.hidden = true;
  if (cartView === "done") cartView = "cart";
  document.body.classList.remove("lock");
  fab.focus();
}
function sendOrder() {
  var u = UI[lang];
  keepForm();
  var name = me.name.trim(),
    phone = Cart.cleanPhone(me.phone),
    err = document.getElementById("who-err");
  if (!name) {
    err.textContent = u.needName;
    document.getElementById("who-name").focus();
    return;
  }
  if (!Cart.validPhone(phone)) {
    err.textContent = u.needPhone;
    document.getElementById("who-phone").focus();
    return;
  }
  try {
    localStorage.setItem(ME_KEY, JSON.stringify({ name: name, phone: me.phone.trim() }));
  } catch (e) {}
  var sent = cart.slice(),
    snapItems = items;
  cartView = "sending";
  renderCart();
  MenuData.placeOrder(name, phone, Cart.payload(sent)).then(
    function(order) {
      var text = Cart.message(sent, snapItems, order, { name: name, phone: phone }, {
        neworder: u.neworder, name: u.yourName, phone: u.yourPhone, subtotal: u.subtotal,
        delivery: u.delivery, total: u.total, lbp: u.lbp
      }, nm, CONFIG.lbpRate);
      var url = "https://wa.me/" + String(CONFIG.whatsapp).replace(/\D/g, "") + "?text=" + encodeURIComponent(text);
      lastOrder = { id: order.order_id, url: url };
      cart = [];
      saveCart();
      cartView = "done";
      cartRefresh();
      renderCart();
      try {
        window.location.href = url;
      } catch (e) {}
    },
    function(e) {
      var msg = String((e && e.message) || "");
      if (/turned off/i.test(msg)) failMsg = u.ordersOff;
      else if (/no longer available|choose a flavor/i.test(msg)) {
        failMsg = u.cartChanged;
        load(true);
      } else if (/phone/i.test(msg)) failMsg = u.needPhone;
      else if (/name/i.test(msg)) failMsg = u.needName;
      else failMsg = u.sendFailed;
      cartView = "failed";
      renderCart();
    }
  );
}
/* ---- flavor and toppings pop-up ----
   Items with flavors: pick one flavor (cheapest is picked already), then the
   toppings (optional, can be skipped). Items with only toppings: toppings. */
var tp = document.createElement("div");
tp.className = "sheet";
tp.hidden = true;
tp.setAttribute("role", "dialog");
tp.setAttribute("aria-modal", "true");
tp.setAttribute("aria-labelledby", "tp-title");
tp.innerHTML =
  '<div class="panel"><div class="phead"><h2 id="tp-title"></h2><button type="button" class="x" data-tp="close">×</button></div>' +
  '<div class="pbody" id="tp-body"></div><div class="pfoot" id="tp-foot"></div></div>';
document.body.appendChild(tp);
var tpState = null;
function openTp(o, b, line) {
  var f = Cart.hasFlavors(o) ? (line && line.f != null ? line.f : Cart.cheapestFlavor(o).id) : null;
  tpState = {
    o: o,
    b: b,
    step: Cart.hasFlavors(o) ? "flavor" : "toppings",
    f: f,
    t: line ? line.t.slice() : []
  };
  renderTp();
  tp.hidden = false;
  document.body.classList.add("lock");
  var first = tp.querySelector("input:checked,input,button.pri");
  if (first) first.focus();
}
function closeTp() {
  tp.hidden = true;
  tpState = null;
  if (sheet.hidden) document.body.classList.remove("lock");
}
function renderTp() {
  if (!tpState) return;
  var u = UI[lang],
    o = tpState.o,
    h = "",
    f = "",
    price = Cart.unit(o, { f: tpState.f, t: tpState.t }).lbp;
  document.getElementById("tp-title").textContent = nm(o);
  tp.querySelector(".x").setAttribute("aria-label", u.close);
  if (tpState.step === "flavor") {
    h = '<p class="tpq">' + esc(u.pickFlavor) + '</p><div class="tplist" role="radiogroup">';
    o.flavors_list.forEach(function(x) {
      h += '<label class="tpi"><input type="radio" name="tpf" value="' + x.id + '"' + (tpState.f === x.id ? " checked" : "") +
        '><span class="tn">' + esc(nm(x)) + "</span>" +
        '<span class="tpr" dir="ltr">' + both(Number(o.item_lbp) + Number(x.price)) + "</span></label>";
    });
    h += "</div>";
    f = Cart.hasToppings(o)
      ? '<button class="btn pri" type="button" data-tp="next">' + esc(u.next) + "</button>"
      : '<button class="btn pri" type="button" data-tp="add">' + esc(u.add) + " · " + esc(money(price)) + "</button>";
  } else {
    h = '<p class="tpq">' + esc(u.tpPick) + ' <small>' + esc(u.optional) + '</small></p><div class="tplist">';
    o.toppings_list.forEach(function(x) {
      var p = Number(x.price) || 0;
      h += '<label class="tpi"><input type="checkbox" value="' + x.id + '"' + (tpState.t.indexOf(x.id) > -1 ? " checked" : "") +
        '><span class="tn">' + esc(nm(x)) + "</span>" +
        (p ? '<span class="tpr" dir="ltr">+' + both(p) + "</span>" : "") + "</label>";
    });
    h += "</div>";
    f = '<button class="btn pri" type="button" data-tp="add">' + esc(u.add) + " · " + esc(money(price)) + "</button>" +
      (tpState.t.length ? "" : '<button class="btn sec" type="button" data-tp="skip">' + esc(u.skip) + "</button>") +
      (Cart.hasFlavors(o) ? '<button class="btn sec" type="button" data-tp="back">' + esc(u.back) + "</button>" : "");
  }
  h += '<p class="tptot" dir="ltr">' + both(price) + "</p>";
  document.getElementById("tp-body").innerHTML = h;
  document.getElementById("tp-foot").innerHTML = f;
}
tp.addEventListener("click", function(e) {
  if (e.target === tp) {
    closeTp();
    return;
  }
  var b = e.target.closest("[data-tp]");
  if (!b || !tpState) return;
  var a = b.dataset.tp,
    s = tpState;
  if (a === "close") closeTp();
  else if (a === "next") {
    s.step = "toppings";
    renderTp();
  } else if (a === "back") {
    s.step = "flavor";
    renderTp();
  } else if (a === "add" || a === "skip") {
    closeTp();
    addToCart(s.o, s.f, a === "skip" ? [] : s.t, s.b);
  }
});
tp.addEventListener("change", function(e) {
  if (!tpState) return;
  var v = +e.target.value;
  if (e.target.type === "radio") tpState.f = v;
  else if (e.target.type === "checkbox") {
    tpState.t = tpState.t.filter(function(x) {
      return x !== v;
    });
    if (e.target.checked) tpState.t.push(v);
    tpState.t.sort(function(a, b) {
      return a - b;
    });
  }
  renderTp();
  var again = tp.querySelector('input[value="' + v + '"]');
  if (again) again.focus();
});
fab.onclick = openCart;
menu.addEventListener("click", function(e) {
  var b = e.target.closest(".add");
  if (!b) return;
  var o = itemById(+b.dataset.id);
  if (!o) return;
  if (Cart.hasFlavors(o) || Cart.hasToppings(o)) openTp(o, b);
  else addToCart(o, null, [], b);
});
sheet.addEventListener("click", function(e) {
  if (e.target === sheet) {
    closeCart();
    return;
  }
  var b = e.target.closest("[data-act]");
  if (!b) return;
  var a = b.dataset.act,
    i = +b.dataset.i,
    l = cart[i];
  if (a === "close") closeCart();
  else if (a === "checkout") {
    cartView = "checkout";
    renderCart();
    var n = document.getElementById(me.name ? "who-phone" : "who-name");
    if (n && !(me.name && me.phone)) n.focus();
  } else if (a === "back") {
    keepForm();
    cartView = "cart";
    renderCart();
  } else if (a === "send") sendOrder();
  else if (l) {
    var o = itemById(l.p);
    if (a === "inc" && o && (Cart.hasFlavors(o) || l.t.length)) {
      // each flavored / topped one is its own line: ask again for the new one
      openTp(o, null, l);
      return;
    }
    if (a === "inc") cart = Cart.changeQty(cart, i, 1);
    else if (a === "dec") cart = Cart.changeQty(cart, i, -1);
    else if (a === "rm") cart = Cart.remove(cart, i);
    saveCart();
    cartRefresh();
  }
});
sheet.addEventListener("submit", function(e) {
  e.preventDefault();
  if (cartView === "checkout" || cartView === "failed") sendOrder();
});
document.addEventListener("keydown", function(e) {
  if (e.key !== "Escape") return;
  if (!tp.hidden) closeTp();
  else if (!sheet.hidden) closeCart();
});
function mark(id) {
  tabs.querySelectorAll("button").forEach(function(b) {
    b.setAttribute("aria-pressed", b.dataset.id == id);
  });
}
function say(key, retry) {
  tabs.innerHTML = "";
  if (io) io.disconnect();
  menu.innerHTML =
    '<div class="msg">' +
    esc(UI[lang][key]) +
    (retry
      ? '<br><button type="button" id="retry">' +
        esc(UI[lang].retry) +
        "</button>"
      : "") +
    "</div>";
  if (retry)
    document.getElementById("retry").onclick = function() {
      say("loading");
      load();
    };
}
function setText(id, t) {
  var el = document.getElementById(id);
  if (el) el.textContent = t;
}
function render() {
  var u = UI[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  setText("tag", u.tag);
  setText("love", u.love);
  setText("follow", u.follow);
  setText("lang", u.toggle);
  setText("cardtext", u.myCard);
  cartRefresh();
  if (!items) return;
  if (!items.length) {
    say("empty");
    return;
  }
  var list = items.slice().sort(function(a, b) {
    var x = parseFloat(a.order),
      y = parseFloat(b.order);
    if (isNaN(x)) x = 1e9;
    if (isNaN(y)) y = 1e9;
    return x - y || a._k - b._k;
  });
  var by = {},
    cats = [];
  list.forEach(function(o) {
    var c = by[o.category];
    if (!c) {
      c = by[o.category] = { name: o.category, i: [] };
      cats.push(c);
    }
    [
      "subtitle",
      "subtitle_ar",
      "note",
      "note_ar",
      "flavors",
      "flavors_ar",
      "category_ar"
    ].forEach(function(f) {
      if (!c[f] && o[f]) c[f] = o[f];
    });
    c.i.push(o);
  });
  tabs.innerHTML = "";
  menu.innerHTML = "";
  if (io) io.disconnect();
  io = new IntersectionObserver(
    function(es) {
      es.forEach(function(e) {
        if (e.isIntersecting) mark(e.target.id);
      });
    },
    { rootMargin: "-30% 0px -60% 0px" }
  );
  cats.forEach(function(c, k) {
    var id = "c" + k,
      title = tr(c, "category") || c.name;
    if (lang === "ar" && c.category_ar) title = c.category_ar;
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = title;
    b.dataset.id = id;
    b.setAttribute("aria-pressed", k == 0);
    b.onclick = function() {
      document.getElementById(id).scrollIntoView({ block: "start" });
      mark(id);
    };
    tabs.appendChild(b);
    var sub = tr(c, "subtitle"),
      note = tr(c, "note"),
      fl = tr(c, "flavors");
    var h =
      '<section id="' +
      id +
      '"><h2>' +
      esc(title) +
      (sub ? "<span>" + esc(sub) + "</span>" : "") +
      "</h2>" +
      (note ? '<p class="note">' + esc(note) + "</p>" : "") +
      '<div class="list">';
    c.i.forEach(function(x) {
      var im = imgUrl(x.image),
        em = esc(x.emoji || "🍩"),
        d = tr(x, "description");
      h +=
        '<article class="item">' +
        (im
          ? '<button type="button" class="em zoom" data-src="' +
            esc(im.replace("sz=w400", "sz=w1200")) +
            '" data-small="' +
            esc(im) +
            '" data-alt="' +
            esc(tr(x, "name")) +
            '">'
          : '<div class="em">') +
        (im
          ? '<img src="' +
            esc(im) +
            '" alt="' +
            esc(tr(x, "name")) +
            '" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(document.createTextNode(this.dataset.e))" data-e="' +
            em +
            '">'
          : '<span aria-hidden="true">' + em + "</span>") +
        (im ? "</button>" : "</div>") +
        "<div><h3>" +
        esc(tr(x, "name")) +
        "</h3>" +
        (d ? "<p>" + esc(d) + "</p>" : "") +
        '</div><div class="price">' +
        prices(x) +
        "</div>" +
        cartBtn(x) +
        "</article>";
    });
    h +=
      "</div>" +
      (fl ? '<div class="flav"><p>' + esc(fl) + "</p></div>" : "") +
      "</section>";
    menu.insertAdjacentHTML("beforeend", h);
    io.observe(document.getElementById(id));
  });
}
function load(quiet) {
  MenuData.fetchMenu()
    .then(function(data) {
      var raw = JSON.stringify(data);
      if (raw === lastRaw && items) return;
      lastRaw = raw;
      var st = data.settings || {};
      if (st.whatsapp) CONFIG.whatsapp = String(st.whatsapp);
      if (st.exchange_rate != null) CONFIG.lbpRate = Number(st.exchange_rate) || 0;
      if (st.delivery_fee != null) CONFIG.deliveryFeeLbp = Number(st.delivery_fee) || 0;
      CONFIG.ordering = st.orders_on !== false;
      var cl = document.getElementById("cardlink");
      if (cl) {
        var href = MenuData.cardLink(st);
        cl.hidden = !href;
        cl.setAttribute("data-base", href);
        if (href) cl.href = MenuData.cardHref(href, me);
        // Use the latest saved name and phone (they may change at checkout).
        cl.onclick = function() {
          var b = cl.getAttribute("data-base");
          if (b) cl.href = MenuData.cardHref(b, me);
        };
      }
      items = MenuData.toItems(data);
      render();
    })
    .catch(function() {
      if (!items && !quiet) say("error", true);
    });
}
var langBtn = document.getElementById("lang");
if (langBtn)
  langBtn.onclick = function() {
    lang = lang === "en" ? "ar" : "en";
    try {
      localStorage.setItem("sg-lang", lang);
    } catch (e) {}
    render();
  };
render();
if (!items)
  menu.innerHTML = '<div class="msg">' + esc(UI[lang].loading) + "</div>";
load();
if (CONFIG.refreshSeconds > 0) {
  setInterval(function() {
    if (!document.hidden) load(true);
  }, CONFIG.refreshSeconds * 1000);
}
var lb = document.getElementById("lb"),
  lbimg = document.getElementById("lbimg"),
  lbcap = document.getElementById("lbcap"),
  lbx = document.getElementById("lbx"),
  lastZoom = null;
function openLb(b) {
  lastZoom = b;
  lbimg.onerror = function() {
    lbimg.onerror = null;
    lbimg.src = b.dataset.small;
  };
  lbimg.src = b.dataset.src;
  lbimg.alt = b.dataset.alt;
  lbcap.textContent = b.dataset.alt;
  lbx.setAttribute("aria-label", UI[lang].close);
  lb.hidden = false;
  document.body.classList.add("lock");
  lbx.focus();
}
function closeLb() {
  lb.hidden = true;
  lbimg.removeAttribute("src");
  document.body.classList.remove("lock");
  if (lastZoom) lastZoom.focus();
}
menu.addEventListener("click", function(e) {
  var b = e.target.closest(".zoom");
  if (b) openLb(b);
});
lb.addEventListener("click", closeLb);
document.addEventListener("keydown", function(e) {
  if (e.key === "Escape" && !lb.hidden) closeLb();
});
