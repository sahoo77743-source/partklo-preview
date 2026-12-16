/* Partklo dev site core: config, i18n, layout, catalog data, cart. DEVELOPMENT ONLY. */
(function () {
  "use strict";
  var P = (window.Partklo = window.Partklo || {});
  var LS_LANG = "partklo_dev_lang", LS_CART = "partklo_dev_cart";

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function T(en, ar) { return '<span class="t-en" lang="en">' + en + '</span><span class="t-ar" lang="ar">' + ar + "</span>"; }
  P.esc = esc; P.T = T;
  P.lang = function () { return document.documentElement.getAttribute("data-lang") || "ar"; };
  P.pick = function (en, ar) { return P.lang() === "ar" ? (ar || en) : (en || ar); };

  P.setLang = function (l) {
    var h = document.documentElement;
    h.setAttribute("data-lang", l); h.setAttribute("lang", l); h.setAttribute("dir", l === "ar" ? "rtl" : "ltr");
    try { localStorage.setItem(LS_LANG, l); } catch (e) {}
    document.querySelectorAll(".lang button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.l === l)); });
    document.querySelectorAll("[data-ph-en]").forEach(function (el) { el.placeholder = l === "ar" ? el.dataset.phAr : el.dataset.phEn; });
    document.querySelectorAll("[data-title-en]").forEach(function () {});
    var tt = document.querySelector("meta[name=title-ar]");
    if (tt) document.title = l === "ar" ? tt.content : document.querySelector("meta[name=title-en]").content;
    document.dispatchEvent(new CustomEvent("partklo:lang", { detail: l }));
  };
  (function initLang() {
    var l = "ar"; try { l = localStorage.getItem(LS_LANG) || "ar"; } catch (e) {}
    var q = new URLSearchParams(location.search).get("lang"); if (q === "en" || q === "ar") l = q;
    document.documentElement.setAttribute("data-lang", l); document.documentElement.setAttribute("lang", l); document.documentElement.setAttribute("dir", l === "ar" ? "rtl" : "ltr");
  })();

  /* ---------- config + data ---------- */
  var cfgP, catP;
  P.config = function () { return cfgP || (cfgP = fetch("config/site_config.json", { cache: "no-store" }).then(function (r) { return r.json(); })); };
  P.catalog = function () {
    return catP || (catP = fetch("data/catalog.public.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : { items: [] }; }).then(function (d) { return d.items || []; }).catch(function () { return []; }));
  };
  P.CATS = [
    ["engine", "Engine", "المحرك"], ["brakes", "Brakes", "الفرامل"], ["suspension", "Suspension", "نظام التعليق"],
    ["electrical", "Electrical", "الكهرباء"], ["body", "Body", "البودي"], ["lighting", "Lighting", "الإضاءة"],
    ["cooling", "Cooling", "التبريد"], ["transmission", "Transmission", "ناقل الحركة (القير)"], ["filters", "Filters", "الفلاتر"],
    ["interior", "Interior", "الداخلية"], ["other", "Other", "أخرى"]
  ];
  P.catName = function (k) { var c = P.CATS.filter(function (x) { return x[0] === k; })[0] || P.CATS[P.CATS.length - 1]; return T(c[1], c[2]); };

  /* ---------- VIN helpers (shared with admin) ---------- */
  P.normVin = function (v) { return String(v || "").replace(/\s+/g, "").toUpperCase(); };
  P.validateVin = function (v, older) {
    v = P.normVin(v);
    if (!v) return { ok: false, en: "Enter a chassis number (VIN)", ar: "أدخل رقم الشاصي" };
    if (older) return /^[A-Z0-9-]{6,20}$/.test(v) ? { ok: true } : { ok: false, en: "Older-vehicle chassis number must be 6-20 letters/digits (hyphen allowed)", ar: "رقم شاصي المركبة القديمة يجب أن يكون من 6 إلى 20 حرفاً أو رقماً (يُسمح بالشرطة)" };
    if (v.length !== 17) return { ok: false, en: "Chassis number (VIN) must be exactly 17 characters", ar: "رقم الشاصي يجب أن يكون 17 خانة بالضبط" };
    if (/[IOQ]/.test(v)) return { ok: false, en: "Chassis number (VIN) cannot contain the letters I, O or Q", ar: "رقم الشاصي لا يحتوي على الحروف I أو O أو Q" };
    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(v)) return { ok: false, en: "Chassis number (VIN) may contain only letters and digits", ar: "رقم الشاصي يحتوي على حروف وأرقام فقط" };
    return { ok: true };
  };
  P.sha256 = function (s) {
    if (!(window.crypto && crypto.subtle)) return Promise.resolve("");
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    });
  };

  /* ---------- badges / cards ---------- */
  P.condBadges = function (it, big) {
    var c = big ? " badge-lg" : "";
    if (it.condition === "used") {
      return '<span class="badge badge-used' + c + '">Used / مستعمل</span>' +
        (it.grade ? '<span class="badge badge-grade' + c + '">' + T("Grade " + esc(it.grade), "الدرجة " + esc(it.grade)) + "</span>" : "");
    }
    return '<span class="badge badge-new' + c + '">New / جديد</span>';
  };
  P.sampleBadge = function (it) { return it.is_sample ? '<span class="badge badge-sample">SAMPLE / عيّنة</span>' : ""; };
  P.money = function (n) { return "AED " + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }); };
  P.years = function (it) { return it.year_from ? (it.year_from + (it.year_to && it.year_to !== it.year_from ? "–" + it.year_to : "")) : ""; };
  P.photo = function (it, i) { return (it.photo_urls && it.photo_urls[i]) || "assets/img/photo-slot.svg"; };
  P.vinRow = function (it) {
    if (!it.chassis_display) return "";
    return '<div class="vin-row">' + T("Chassis No. (VIN)", "رقم الشاصي") + ': <span class="mono ltr">' + esc(it.chassis_display) + "</span></div>";
  };
  P.card = function (it) {
    var name = P.pick(it.name_en, it.name_ar);
    var href = "part.html?id=" + encodeURIComponent(it.id);
    return '<article class="card' + (it.condition === "used" ? " is-used" : "") + '" data-id="' + esc(it.id) + '">' +
      '<a class="card-media" href="' + href + '" tabindex="-1" aria-hidden="true"><img loading="lazy" src="' + esc(P.photo(it, 0)) + '" alt=""><div class="badges">' + P.sampleBadge(it) + "</div></a>" +
      '<div class="card-body"><div class="badges">' + P.condBadges(it) + "</div>" +
      '<h3 class="card-title"><a href="' + href + '">' + esc(name) + "</a></h3>" +
      '<div class="meta"><span>' + T("Part No.", "رقم القطعة") + ': <b class="mono ltr">' + esc(it.part_number) + "</b></span>" +
      "<span>" + esc([it.make, it.model].filter(Boolean).join(" ")) + (P.years(it) ? ' · <span class="ltr">' + P.years(it) + "</span>" : "") + "</span></div>" +
      (it.condition === "used" ? P.vinRow(it) : "") +
      '<div class="card-foot"><div class="price">' + P.money(it.price_aed) + (it.is_sample ? ' <small>' + T("sample price", "سعر تجريبي") + "</small>" : "") + "</div>" +
      '<button class="btn btn-ghost btn-sm" data-add="' + esc(it.id) + '">' + T("Add to cart", "أضف للسلة") + "</button></div></div></article>";
  };

  /* ---------- cart ---------- */
  P.cart = {
    get: function () { try { return JSON.parse(localStorage.getItem(LS_CART) || "[]"); } catch (e) { return []; } },
    set: function (c) { localStorage.setItem(LS_CART, JSON.stringify(c)); P.updateCartCount(); },
    add: function (it, qty) {
      var c = P.cart.get(), row = c.filter(function (x) { return x.id === it.id; })[0];
      var max = it.condition === "used" ? 1 : 20;
      if (row) row.qty = Math.min(max, row.qty + (qty || 1)); else c.push({ id: it.id, qty: Math.min(max, qty || 1) });
      P.cart.set(c);
    },
    setQty: function (id, q) { var c = P.cart.get().map(function (x) { if (x.id === id) x.qty = q; return x; }).filter(function (x) { return x.qty > 0; }); P.cart.set(c); },
    remove: function (id) { P.cart.set(P.cart.get().filter(function (x) { return x.id !== id; })); },
    lines: function () {
      return P.catalog().then(function (items) {
        var m = {}; items.forEach(function (i) { m[i.id] = i; });
        return P.cart.get().filter(function (x) { return m[x.id]; }).map(function (x) { return { item: m[x.id], qty: x.qty }; });
      });
    }
  };
  P.updateCartCount = function () {
    var n = P.cart.get().reduce(function (a, x) { return a + x.qty; }, 0);
    document.querySelectorAll(".cart-count").forEach(function (el) { el.textContent = n; });
  };
  P.toast = function (html) {
    var t = document.querySelector(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.innerHTML = html; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove("show"); }, 2200);
  };
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-add]"); if (!b) return;
    e.preventDefault();
    P.catalog().then(function (items) {
      var it = items.filter(function (x) { return x.id === b.dataset.add; })[0];
      if (it) { P.cart.add(it, 1); P.toast(T("Added to cart", "أُضيفت إلى السلة")); }
    });
  });

  /* ---------- layout ---------- */
  var LOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="#1E222B" stroke="#3A4150"/><g fill="#F3F1EC">' +
    [0, 45, 90, 135, 180, 225, 270, 315].map(function (a) { return '<rect x="21.4" y="8.5" width="5.2" height="6" rx="1.2" transform="rotate(' + a + ' 24 24)"/>'; }).join("") +
    '<circle cx="24" cy="24" r="12"/></g><circle cx="24" cy="24" r="5.2" fill="#1E222B"/><path d="M5.5 38.5C16 42 30 40 38.5 29" fill="none" stroke="#E8A33D" stroke-width="3.6" stroke-linecap="round"/><path d="M33.2 28.6 41.6 24.4 41.4 34.2Z" fill="#E8A33D"/></svg>';
  P.LOGO = LOGO;
  var NAV = [
    ["index.html", "Home", "الرئيسية", "home"], ["catalog.html", "Catalog", "الكتالوج", "catalog"],
    ["catalog.html?condition=used", "Used parts", "قطع مستعملة", "used"], ["suppliers.html", "Become a supplier", "انضم كمورد", "suppliers"],
    ["about.html", "About", "من نحن", "about"], ["contact.html", "Contact", "تواصل معنا", "contact"]
  ];
  function header(page) {
    var nav = NAV.map(function (n) {
      var cur = n[3] === page || (page === "catalog" && n[3] === "used" && /condition=used/.test(location.search) && false);
      if (page === "catalog" && /condition=used/.test(location.search)) cur = n[3] === "used"; 
      return '<a href="' + n[0] + '"' + (cur ? ' aria-current="page"' : "") + ">" + T(n[1], n[2]) + "</a>";
    }).join("");
    return '<a class="skip" href="#main">' + T("Skip to content", "انتقل إلى المحتوى") + "</a>" +
      '<div class="devstrip">' + T("Development preview — not public. Listings are SAMPLE data. Payments are not live.", "نسخة تطوير — غير منشورة. القطع المعروضة بيانات تجريبية (عيّنة). الدفع غير مفعّل.") + "</div>" +
      '<header class="site-head"><div class="wrap head-bar">' +
      '<a class="brand" href="index.html" aria-label="Partklo">' + LOGO + '<span class="name">Part<b>klo</b></span></a>' +
      '<nav class="nav" id="nav" aria-label="Main">' + nav + "</nav>" +
      '<div class="head-tools"><div class="lang" role="group" aria-label="Language"><button type="button" data-l="ar">ع</button><button type="button" data-l="en">EN</button></div>' +
      '<a class="cart-link" href="cart.html"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg><span class="lbl">' + T("Cart", "السلة") + '</span><span class="cart-count">0</span></a>' +
      '<button class="menu-btn" type="button" aria-controls="nav" aria-expanded="false">' + T("Menu", "القائمة") + "</button></div></div></header>";
  }
  function footer(c) {
    return '<footer class="site-foot"><div class="wrap"><div class="foot-grid">' +
      '<div><a class="brand" href="index.html" aria-label="Partklo">' + LOGO + '<span class="name">Part<b>klo</b></span></a>' +
      '<p class="muted" style="margin-top:12px;max-width:30em">' + T("An auto spare-parts marketplace from the UAE, connecting UAE suppliers with buyers. Pre-launch.", "منصة لقطع غيار السيارات من دولة الإمارات، تربط موردي القطع في الإمارات بالمشترين. قبل الإطلاق.") + "</p></div>" +
      "<div><h4>" + T("Marketplace", "المنصة") + '</h4><ul><li><a href="catalog.html">' + T("Catalog", "الكتالوج") + '</a></li><li><a href="catalog.html?condition=used">' + T("Used parts", "قطع مستعملة") + '</a></li><li><a href="suppliers.html">' + T("Become a supplier", "انضم كمورد") + '</a></li><li><a href="about.html">' + T("About", "من نحن") + "</a></li></ul></div>" +
      "<div><h4>" + T("Legal", "قانوني") + '</h4><ul><li><a href="terms.html">' + T("Terms", "الشروط") + '</a></li><li><a href="privacy.html">' + T("Privacy", "الخصوصية") + '</a></li><li><a href="returns.html">' + T("Returns", "الاسترجاع") + '</a></li><li><a href="payment-method.html">' + T("How payment works", "طريقة الدفع") + '</a></li><li><a href="about.html#licence">' + T("Trade licence", "الرخصة التجارية") + "</a></li></ul></div>" +
      "<div><h4>" + T("Contact", "تواصل") + '</h4><ul><li><a class="ltr" href="mailto:' + esc(c.contact.email) + '">' + esc(c.contact.email) + '</a></li><li><a class="ltr" href="' + esc(c.contact.whatsapp_link) + '" rel="noopener" target="_blank">WhatsApp ' + esc(c.contact.whatsapp_display) + "</a></li></ul></div>" +
      '</div><div class="foot-bottom"><span>© <span class="ltr">2026</span> Partklo</span><span>' + T("Development preview · sample data · payments not live", "نسخة تطوير · بيانات تجريبية · الدفع غير مفعّل") + "</span></div></div></footer>";
  }

  P.ready = P.config().then(function (c) {
    P.cfg = c;
    var page = document.body.getAttribute("data-page") || "";
    var top = document.createElement("div"); top.innerHTML = header(page);
    while (top.firstChild) document.body.insertBefore(top.lastChild, document.body.firstChild);
    var f = document.createElement("div"); f.innerHTML = footer(c); document.body.appendChild(f.firstChild);
    document.querySelectorAll(".lang button").forEach(function (b) { b.addEventListener("click", function () { P.setLang(b.dataset.l); }); });
    var mb = document.querySelector(".menu-btn");
    mb.addEventListener("click", function () { var n = document.getElementById("nav"); var o = n.classList.toggle("open"); mb.setAttribute("aria-expanded", String(o)); });
    document.querySelectorAll("[data-contact=email]").forEach(function (a) { a.href = "mailto:" + c.contact.email; a.querySelectorAll(".v").forEach(function (v) { v.textContent = c.contact.email; }); });
    document.querySelectorAll("[data-contact=whatsapp]").forEach(function (a) { a.href = c.contact.whatsapp_link; a.querySelectorAll(".v").forEach(function (v) { v.textContent = c.contact.whatsapp_display; }); });
    P.setLang(P.lang());
    P.updateCartCount();
    return c;
  });
})();
