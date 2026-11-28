/* ===== SETTINGS ===== */
var CONFIG = {
  sheetUrl:
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vRRiejCatJcQ7X7ae8bS83fGp3G4adJ0NaIg4D4u80nz9JnsUOY-Go2Alavi0Y8Q2s5fOCz77PRR-bl/pub?gid=1595696703&single=true&output=csv", // paste your published Google Sheet CSV link here
  whatsapp: "96170028357", // shop WhatsApp number with country code, no + or spaces, e.g. "96170123456"
  lbpRate: 90000, // e.g. 89500. Used only when a row has no price_lbp. 0 = don't auto-convert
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
    order: "Order on WhatsApp",
    msg: "Hi, I’d like to order:",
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
    order: "اطلب عبر واتساب",
    msg: "مرحبًا، أود أن أطلب:",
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
function waBtn(o) {
  if (!CONFIG.whatsapp) return "";
  var u = num(o.price_usd),
    l = num(o.price_lbp),
    p = [];
  if (l == null && u != null && CONFIG.lbpRate)
    l = Math.round(u * CONFIG.lbpRate / 1000) * 1000;
  if (u != null) p.push("$" + (u % 1 ? u.toFixed(2) : u));
  if (l != null) p.push(l.toLocaleString("en-US") + " " + UI[lang].lbp);
  var t =
    UI[lang].msg +
    "\n" +
    tr(o, "name") +
    (p.length ? " (" + p.join(" / ") + ")" : "");
  var url =
    "https://wa.me/" +
    CONFIG.whatsapp.replace(/\D/g, "") +
    "?text=" +
    encodeURIComponent(t);
  return (
    '<a class="wa" href="' +
    esc(url) +
    '" target="_blank" rel="noopener">' +
    esc(UI[lang].order) +
    "</a>"
  );
}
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
function render() {
  var u = UI[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.getElementById("tag").textContent = u.tag;
  document.getElementById("love").textContent = u.love;
  document.getElementById("follow").textContent = u.follow;
  document.getElementById("lang").textContent = u.toggle;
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
        '<article class="item"><div class="em">' +
        (im
          ? '<img src="' +
            esc(im) +
            '" alt="' +
            esc(tr(x, "name")) +
            '" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(document.createTextNode(this.dataset.e))" data-e="' +
            em +
            '">'
          : '<span aria-hidden="true">' + em + "</span>") +
        "</div>" +
        "<div><h3>" +
        esc(tr(x, "name")) +
        "</h3>" +
        (d ? "<p>" + esc(d) + "</p>" : "") +
        '</div><div class="price">' +
        prices(x) +
        "</div>" +
        waBtn(x) +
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
document.getElementById("lang").onclick = function() {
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
