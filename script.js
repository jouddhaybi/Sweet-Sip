/* ===== SETTINGS ===== */
var CONFIG = {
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
    h = "";
  if (l == null && u != null && CONFIG.lbpRate)
    l = Math.round(u * CONFIG.lbpRate / 1000) * 1000;
  if (u != null)
    h +=
      '<span class="usd" dir="ltr">$' +
      esc(u % 1 ? u.toFixed(2) : u) +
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
        return (
          x && typeof x.c === "string" && typeof x.n === "string" && x.q >= 1
        );
      })
      .map(function(x) {
        return { c: x.c, n: x.n, q: Math.min(99, Math.floor(x.q)) };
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
function unitLbp(o) {
  var l = num(o.price_lbp),
    u = num(o.price_usd);
  if (l == null && u != null && CONFIG.lbpRate)
    l = Math.round(u * CONFIG.lbpRate / 1000) * 1000;
  return l;
}
function money(n) {
  return n.toLocaleString("en-US") + " " + UI[lang].lbp;
}
function usd(n) {
  return "$" + n.toFixed(2);
}
function cartLines() {
  if (!items) return null;
  var kept = cart.filter(function(x) {
    return items.some(function(o) {
      return o.category === x.c && o.name === x.n;
    });
  });
  if (kept.length !== cart.length) {
    cart = kept;
    saveCart();
  }
  return cart.map(function(x, i) {
    var o = items.filter(function(o) {
      return o.category === x.c && o.name === x.n;
    })[0];
    return { i: i, o: o, q: x.q, l: unitLbp(o) };
  });
}
function totals(lines) {
  var s = 0;
  lines.forEach(function(x) {
    if (x.l != null) s += x.l * x.q;
  });
  var d = CONFIG.deliveryFeeLbp || 0,
    t = s + d;
  return {
    sub: s,
    del: d,
    tot: t,
    usd: CONFIG.lbpRate ? t / CONFIG.lbpRate : null
  };
}
function orderText(lines, t) {
  var u = UI[lang],
    a = [u.neworder];
  lines.forEach(function(x) {
    a.push(
      x.q +
        " × " +
        tr(x.o, "name") +
        (x.l != null ? " — " + money(x.l * x.q) : "")
    );
  });
  a.push("");
  a.push(u.subtotal + ": " + money(t.sub));
  a.push(u.delivery + ": " + money(t.del));
  a.push(
    u.total +
      ": " +
      money(t.tot) +
      (t.usd != null ? " (" + usd(t.usd) + ")" : "")
  );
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
  if (!CONFIG.whatsapp) return "";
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
function addItem(c, n) {
  var f = cart.filter(function(x) {
    return x.c === c && x.n === n;
  })[0];
  if (f) f.q = Math.min(99, f.q + 1);
  else cart.push({ c: c, n: n, q: 1 });
  saveCart();
  cartRefresh();
}
function row(label, val, cls) {
  return (
    '<div class="sum ' +
    (cls || "") +
    '"><span>' +
    esc(label) +
    '</span><span dir="ltr">' +
    val +
    "</span></div>"
  );
}
function renderCart() {
  var u = UI[lang],
    lines = cartLines(),
    h = "",
    f = "";
  if (lines && !lines.length) cartView = "cart";
  document.getElementById("cart-title").textContent =
    cartView === "receipt" ? u.receipt : u.cart;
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
        '<div class="crow"><div class="cn"><b>' +
        esc(tr(x.o, "name")) +
        '</b><span dir="ltr">' +
        (x.l != null ? money(x.l) : "—") +
        "</span></div>" +
        '<button class="rm" type="button" data-act="rm" data-i="' +
        x.i +
        '" aria-label="' +
        esc(u.remove) +
        '">×</button>' +
        '<div class="qty"><button type="button" data-act="dec" data-i="' +
        x.i +
        '" aria-label="' +
        esc(u.qtyDown) +
        '">−</button><span>' +
        x.q +
        '</span><button type="button" data-act="inc" data-i="' +
        x.i +
        '" aria-label="' +
        esc(u.qtyUp) +
        '">+</button></div>' +
        '<div class="cl" dir="ltr">' +
        (x.l != null ? money(x.l * x.q) : "—") +
        "</div></div>";
    });
    f =
      row(u.subtotal, money(t.sub)) +
      '<button class="btn pri" type="button" data-act="checkout">' +
      esc(u.checkout) +
      "</button>";
  } else {
    lines.forEach(function(x) {
      h +=
        '<div class="rl"><span>' +
        x.q +
        " × " +
        esc(tr(x.o, "name")) +
        '</span><span dir="ltr">' +
        (x.l != null ? money(x.l * x.q) : "—") +
        "</span></div>";
    });
    h +=
      "<hr>" +
      row(u.subtotal, money(t.sub)) +
      row(u.delivery, money(t.del)) +
      row(
        u.total,
        money(t.tot) +
          (t.usd != null ? "<small>" + usd(t.usd) + "</small>" : ""),
        "tot"
      );
    f =
      '<a class="btn go" href="' +
      esc(waUrl(lines, t)) +
      '" target="_blank" rel="noopener">' +
      esc(u.proceed) +
      "</a>" +
      '<button class="btn sec" type="button" data-act="back">' +
      esc(u.back) +
      "</button>";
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
  fab.hidden = !CONFIG.whatsapp;
  fab.setAttribute("aria-label", UI[lang].openCart);
  if (!sheet.hidden) renderCart();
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
fab.onclick = openCart;
menu.addEventListener("click", function(e) {
  var b = e.target.closest(".add");
  if (!b) return;
  addItem(b.dataset.c, b.dataset.n);
  b.textContent = UI[lang].added;
  b.classList.add("ok");
  setTimeout(function() {
    b.textContent = UI[lang].add;
    b.classList.remove("ok");
  }, 1000);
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
  if (e.key === "Escape" && !sheet.hidden) closeCart();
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
  if (!CONFIG.sheetUrl) {
    say("setup");
    return;
  }
  fetch(
    CONFIG.sheetUrl +
      (CONFIG.sheetUrl.indexOf("?") > -1 ? "&" : "?") +
      "t=" +
      Date.now()
  )
    .then(function(r) {
      if (!r.ok) throw 0;
      return r.text();
    })
    .then(function(t) {
      if (t === lastRaw && items) return;
      lastRaw = t;
      items = toItems(parseCSV(t));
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
