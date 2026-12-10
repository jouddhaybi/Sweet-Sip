/* ===== SETTINGS ===== */
var CONFIG = {
  // Step 3: products, WhatsApp, rate and delivery fee now come from the database
  // (menu-data.js). The values below are only used until it answers.
  ordering: false, // the cart comes back in step 4 (flavor/topping pop-ups + saved orders)
  sheetUrl:
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vRRiejCatJcQ7X7ae8bS83fGp3G4adJ0NaIg4D4u80nz9JnsUOY-Go2Alavi0Y8Q2s5fOCz77PRR-bl/pub?gid=1595696703&single=true&output=csv", // paste your published Google Sheet CSV link here
  whatsapp: "96170028357", // shop WhatsApp number with country code, no + or spaces, e.g. "96170123456"
  lbpRate: 90000, // e.g. 89500. Used only when a row has no price_lbp. 0 = don't auto-convert
  deliveryFeeLbp: 50000, // delivery fee in LBP added to every order
  refreshSeconds: 120 // how often the page checks the sheet for changes (0 = only on load)
};
/* ==================== */
var UI = {
  en: {
    tag: "Enjoy life, it’s delicious",
    love: "made with love",
    follow: "Follow us",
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
    proceed: "Proceed",
    receipt: "Receipt",
    remove: "Remove",
    close: "Close",
    neworder: "New order",
    openCart: "Open cart",
    qtyUp: "Increase",
    qtyDown: "Decrease",
    tpAsk: "Would you like to add toppings?",
    tpPick: "Choose your toppings",
    yes: "Yes",
    no: "No",
    setup: "Menu link not set yet. Add your Google Sheet link in index.html."
  },
  ar: {
    tag: "استمتع بالحياة، فهي لذيذة",
    love: "صُنع بحب",
    follow: "تابعنا",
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
    proceed: "متابعة",
    receipt: "الفاتورة",
    remove: "حذف",
    close: "إغلاق",
    neworder: "طلب جديد",
    openCart: "فتح السلة",
    qtyUp: "زيادة",
    qtyDown: "إنقاص",
    tpAsk: "هل تريد إضافة إضافات؟",
    tpPick: "اختر الإضافات",
    yes: "نعم",
    no: "لا",
    setup: "لم يتم ربط القائمة بعد. أضف رابط Google Sheet في الملف index.html."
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
function parseCSV(t) {
  var r = [],
    row = [],
    f = "",
    q = false,
    i,
    c;
  for (i = 0; i < t.length; i++) {
    c = t[i];
    if (q) {
      if (c == '"') {
        if (t[i + 1] == '"') {
          f += '"';
          i++;
        } else q = false;
      } else f += c;
    } else if (c == '"') q = true;
    else if (c == ",") {
      row.push(f);
      f = "";
    } else if (c == "\n" || c == "\r") {
      if (c == "\r" && t[i + 1] == "\n") i++;
      row.push(f);
      r.push(row);
      row = [];
      f = "";
    } else f += c;
  }
  if (f !== "" || row.length) {
    row.push(f);
    r.push(row);
  }
  return r;
}
function toItems(rows) {
  var h = rows[0].map(function(x) {
    return x.trim().toLowerCase().replace(/\s+/g, "_");
  });
  return rows
    .slice(1)
    .map(function(r, k) {
      var o = { _k: k };
      h.forEach(function(n, j) {
        o[n] = (r[j] || "").trim();
      });
      if (!o.price_usd && o.price) o.price_usd = o.price;
      return o;
    })
    .filter(function(o) {
      return o.name && o.category && !/^(false|no|0)$/i.test(o.available || "");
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
var CART_KEY = "sg-cart",
  cart = [],
  cartView = "cart";
try {
  var saved = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
  if (Array.isArray(saved))
    cart = saved
      .filter(function(x) {
        return x && typeof x.c === "string" && typeof x.n === "string" && x.q >= 1;
      })
      .map(function(x) {
        return {
          c: x.c,
          n: x.n,
          q: Math.min(99, Math.floor(x.q)),
          t: Array.isArray(x.t)
            ? x.t.filter(function(s) {
                return typeof s === "string";
              })
            : []
        };
      });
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
function findItem(c, n) {
  return (items || []).filter(function(o) {
    return o.category === c && o.name === n;
  })[0];
}
function unitLbp(o) {
  var l = num(o.price_lbp),
    u = num(o.price_usd);
  if (l == null && u != null && CONFIG.lbpRate)
    l = Math.round(u * CONFIG.lbpRate / 1000) * 1000;
  return l;
}
/* ---- toppings ---- */
function splitTop(s) {
  s = String(s || "").trim();
  if (!s) return [];
  var parts = /\s[-–—]\s|[;|\n]/.test(s)
    ? s.split(/\s+[-–—]\s+|[;|\n]+/)
    : s.split(/[,،]+/);
  return parts
    .map(function(x) {
      return x.trim().replace(/^[-–—]\s*/, "");
    })
    .filter(Boolean);
}
function parsePrice(s) {
  var t = s.trim();
  if (/^\d{1,3}([.,]\d{3})+$/.test(t))
    return { lbp: parseInt(t.replace(/[.,]/g, ""), 10) };
  var n = parseFloat(t.replace(/,/g, ""));
  if (isNaN(n)) return {};
  return n >= 1000 ? { lbp: Math.round(n) } : { usd: n };
}
function splitPrice(x) {
  var m = x.match(/^(.*?)(?:\s*[:=]\s*|\s+)(\d[\d.,]*)\s*$/);
  if (!m) return { n: x };
  var p = parsePrice(m[2]);
  return { n: m[1].trim(), lbp: p.lbp, usd: p.usd };
}
function toppingList(o) {
  var raw = (o.toppings || "").trim();
  if (/^(yes|no|true|false|1|0)$/i.test(raw)) return [];
  var ar = splitTop(o.toppings_ar);
  return splitTop(raw).map(function(x, i) {
    var p = splitPrice(x);
    return {
      n: p.n,
      ar: ar[i] ? splitPrice(ar[i]).n : "",
      lbp: p.lbp != null ? p.lbp : null,
      usd: p.usd != null ? p.usd : null
    };
  });
}
function wantsTop(o) {
  var v = o.add_toppings || "";
  if (!v && /^(yes|no|true|false|1|0)$/i.test((o.toppings || "").trim()))
    v = o.toppings;
  return /^(yes|y|true|1|نعم)$/i.test(v.trim()) && toppingList(o).length > 0;
}
function tName(t) {
  return lang === "ar" && t.ar ? t.ar : t.n;
}
function tLbp(t) {
  if (t.lbp != null) return t.lbp;
  return t.usd != null && CONFIG.lbpRate
    ? Math.round(t.usd * CONFIG.lbpRate / 1000) * 1000
    : 0;
}
function lineKey(t) {
  return t.slice().sort().join("|");
}
/* ---- money ---- */
function money(n) {
  return n.toLocaleString("en-US") + " " + UI[lang].lbp;
}
function usd(n) {
  return "$" + n.toFixed(2);
}
function cartLines() {
  if (!items) return null;
  var before = cart.length,
    changed = false,
    out = [];
  cart = cart.filter(function(x) {
    return findItem(x.c, x.n);
  });
  if (cart.length !== before) changed = true;
  cart.forEach(function(x, i) {
    var o = findItem(x.c, x.n),
      tops = toppingList(o).filter(function(t) {
        return x.t.indexOf(t.n) > -1;
      });
    if (tops.length !== x.t.length) {
      x.t = tops.map(function(t) {
        return t.n;
      });
      changed = true;
    }
    var l = unitLbp(o);
    if (l != null)
      tops.forEach(function(t) {
        l += tLbp(t);
      });
    out.push({ i: i, o: o, q: x.q, l: l, tops: tops });
  });
  if (changed) saveCart();
  return out;
}
function topText(x) {
  return x.tops.map(tName).join(lang === "ar" ? "، " : ", ");
}
function totals(lines) {
  var s = 0;
  lines.forEach(function(x) {
    if (x.l != null) s += x.l * x.q;
  });
  var d = CONFIG.deliveryFeeLbp || 0,
    t = s + d;
  return { sub: s, del: d, tot: t, usd: CONFIG.lbpRate ? t / CONFIG.lbpRate : null };
}
function orderText(lines, t) {
  var u = UI[lang],
    a = [u.neworder];
  lines.forEach(function(x) {
    a.push(
      x.q +
        " × " +
        tr(x.o, "name") +
        (x.tops.length ? " (+ " + topText(x) + ")" : "") +
        (x.l != null ? " — " + money(x.l * x.q) : "")
    );
  });
  a.push("");
  a.push(u.subtotal + ": " + money(t.sub));
  a.push(u.delivery + ": " + money(t.del));
  a.push(u.total + ": " + money(t.tot) + (t.usd != null ? " (" + usd(t.usd) + ")" : ""));
  return a.join("\n");
}
function waUrl(lines, t) {
  return (
    "https://wa.me/" +
    String(CONFIG.whatsapp).replace(/\D/g, "") +
    "?text=" +
    encodeURIComponent(orderText(lines, t))
  );
}
function cartBtn(o) {
  if (!CONFIG.whatsapp || !CONFIG.ordering) return "";
  return (
    '<button class="add" type="button" data-c="' +
    esc(o.category) +
    '" data-n="' +
    esc(o.name) +
    '">' +
    esc(UI[lang].add) +
    "</button>"
  );
}
function addItem(c, n, t) {
  var k = lineKey(t),
    f = cart.filter(function(x) {
      return x.c === c && x.n === n && lineKey(x.t) === k;
    })[0];
  if (f) f.q = Math.min(99, f.q + 1);
  else cart.push({ c: c, n: n, q: 1, t: t.slice() });
  saveCart();
  cartRefresh();
}
function row(label, val, cls) {
  return '<div class="sum ' + (cls || "") + '"><span>' + esc(label) + '</span><span dir="ltr">' + val + "</span></div>";
}
function renderCart() {
  var u = UI[lang],
    lines = cartLines(),
    h = "",
    f = "";
  if (lines && !lines.length) cartView = "cart";
  document.getElementById("cart-title").textContent = cartView === "receipt" ? u.receipt : u.cart;
  closeBtn.setAttribute("aria-label", u.close);
  if (!lines) {
    cartbody.innerHTML = '<div class="msg">' + esc(u.loading) + "</div>";
    cartfoot.innerHTML = "";
    return;
  }
  if (!lines.length) {
    cartbody.innerHTML = '<div class="msg">' + esc(u.cartEmpty) + "</div>";
    cartfoot.innerHTML = "";
    return;
  }
  var t = totals(lines);
  if (cartView === "cart") {
    lines.forEach(function(x) {
      h +=
        '<div class="crow"><div class="cn"><b>' + esc(tr(x.o, "name")) + "</b>" +
        (x.tops.length ? '<span class="tops">+ ' + esc(topText(x)) + "</span>" : "") +
        '<span dir="ltr">' + (x.l != null ? money(x.l) : "—") + "</span></div>" +
        '<button class="rm" type="button" data-act="rm" data-i="' + x.i + '" aria-label="' + esc(u.remove) + '">×</button>' +
        '<div class="qty"><button type="button" data-act="dec" data-i="' + x.i + '" aria-label="' + esc(u.qtyDown) + '">−</button><span>' + x.q +
        '</span><button type="button" data-act="inc" data-i="' + x.i + '" aria-label="' + esc(u.qtyUp) + '">+</button></div>' +
        '<div class="cl" dir="ltr">' + (x.l != null ? money(x.l * x.q) : "—") + "</div></div>";
    });
    f = row(u.subtotal, money(t.sub)) +
      '<button class="btn pri" type="button" data-act="checkout">' + esc(u.checkout) + "</button>";
  } else {
    lines.forEach(function(x) {
      h += '<div class="rl"><span>' + x.q + " × " + esc(tr(x.o, "name")) +
        (x.tops.length ? '<small class="rtops">+ ' + esc(topText(x)) + "</small>" : "") +
        '</span><span dir="ltr">' + (x.l != null ? money(x.l * x.q) : "—") + "</span></div>";
    });
    h += "<hr>" + row(u.subtotal, money(t.sub)) + row(u.delivery, money(t.del)) +
      row(u.total, money(t.tot) + (t.usd != null ? "<small>" + usd(t.usd) + "</small>" : ""), "tot");
    f = '<a class="btn go" href="' + esc(waUrl(lines, t)) + '" target="_blank" rel="noopener">' + esc(u.proceed) + "</a>" +
      '<button class="btn sec" type="button" data-act="back">' + esc(u.back) + "</button>";
  }
  cartbody.innerHTML = h;
  cartfoot.innerHTML = f;
}
function cartRefresh() {
  var n = cart.reduce(function(a, x) {
    return a + x.q;
  }, 0);
  badge.textContent = n;
  badge.hidden = !n;
  fab.hidden = !CONFIG.whatsapp || !CONFIG.ordering;
  fab.setAttribute("aria-label", UI[lang].openCart);
  if (!sheet.hidden) renderCart();
  if (!tp.hidden) renderTp();
}
function openCart() {
  cartView = "cart";
  renderCart();
  sheet.hidden = false;
  document.body.classList.add("lock");
  closeBtn.focus();
}
function closeCart() {
  sheet.hidden = true;
  document.body.classList.remove("lock");
  fab.focus();
}
/* ---- toppings pop-up ---- */
var tp = document.createElement("div");
tp.className = "sheet";
tp.hidden = true;
tp.setAttribute("role", "dialog");
tp.setAttribute("aria-modal", "true");
tp.innerHTML =
  '<div class="panel"><div class="phead"><h2 id="tp-title"></h2><button type="button" class="x" data-tp="close">×</button></div>' +
  '<div class="pbody" id="tp-body"></div><div class="pfoot" id="tp-foot"></div></div>';
document.body.appendChild(tp);
var tpState = null;
function flash(b) {
  if (!b) return;
  b.textContent = UI[lang].added;
  b.classList.add("ok");
  setTimeout(function() {
    b.textContent = UI[lang].add;
    b.classList.remove("ok");
  }, 1000);
}
function openTp(o, b) {
  tpState = { o: o, b: b, step: "ask", sel: [] };
  renderTp();
  tp.hidden = false;
  document.body.classList.add("lock");
}
function closeTp() {
  tp.hidden = true;
  tpState = null;
  document.body.classList.remove("lock");
}
function renderTp() {
  if (!tpState) return;
  var u = UI[lang],
    o = tpState.o,
    list = toppingList(o),
    h = "",
    f = "";
  document.getElementById("tp-title").textContent = tr(o, "name");
  if (tpState.step === "ask") {
    h = '<p class="tpq">' + esc(u.tpAsk) + "</p>";
    f = '<button class="btn pri" type="button" data-tp="yes">' + esc(u.yes) + "</button>" +
      '<button class="btn sec" type="button" data-tp="no">' + esc(u.no) + "</button>";
  } else {
    h = '<p class="tpq">' + esc(u.tpPick) + '</p><div class="tplist">';
    list.forEach(function(t, i) {
      var l = tLbp(t);
      h += '<label class="tpi"><input type="checkbox" data-i="' + i + '"' + (tpState.sel[i] ? " checked" : "") +
        '><span class="tn">' + esc(tName(t)) + "</span>" +
        (l ? '<span class="tpr" dir="ltr">+' + esc(money(l)) + "</span>" : "") + "</label>";
    });
    h += "</div>";
    f = '<button class="btn pri" type="button" data-tp="add">' + esc(u.add) + "</button>" +
      '<button class="btn sec" type="button" data-tp="back">' + esc(u.back) + "</button>";
  }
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
    o = tpState.o;
  if (a === "close") closeTp();
  else if (a === "yes") {
    tpState.step = "pick";
    renderTp();
  } else if (a === "back") {
    tpState.step = "ask";
    renderTp();
  } else if (a === "no" || a === "add") {
    var picked =
      a === "no"
        ? []
        : toppingList(o)
            .filter(function(t, i) {
              return tpState.sel[i];
            })
            .map(function(t) {
              return t.n;
            });
    var btn = tpState.b;
    closeTp();
    addItem(o.category, o.name, picked);
    flash(btn);
  }
});
tp.addEventListener("change", function(e) {
  if (tpState && e.target.type === "checkbox")
    tpState.sel[+e.target.dataset.i] = e.target.checked;
});
fab.onclick = openCart;
menu.addEventListener("click", function(e) {
  var b = e.target.closest(".add");
  if (!b) return;
  var o = findItem(b.dataset.c, b.dataset.n);
  if (o && wantsTop(o)) {
    openTp(o, b);
    return;
  }
  addItem(b.dataset.c, b.dataset.n, []);
  flash(b);
});
sheet.addEventListener("click", function(e) {
  if (e.target === sheet) {
    closeCart();
    return;
  }
  var b = e.target.closest("[data-act],.go");
  if (!b) return;
  if (b.classList.contains("go")) {
    setTimeout(function() {
      cart = [];
      saveCart();
      closeCart();
      cartRefresh();
    }, 400);
    return;
  }
  var a = b.dataset.act,
    i = +b.dataset.i;
  if (a === "close") closeCart();
  else if (a === "checkout") {
    cartView = "receipt";
    renderCart();
  } else if (a === "back") {
    cartView = "cart";
    renderCart();
  } else {
    if (a === "inc" && cart[i]) cart[i].q = Math.min(99, cart[i].q + 1);
    else if (a === "dec" && cart[i]) {
      cart[i].q--;
      if (cart[i].q < 1) cart.splice(i, 1);
    } else if (a === "rm") cart.splice(i, 1);
    saveCart();
    cartRefresh();
  }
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
