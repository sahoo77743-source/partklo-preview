/* Partklo dev site core: config, i18n, layout, catalog data, cart. DEVELOPMENT ONLY. */
(function () {
  "use strict";
  var P = (window.Partklo = window.Partklo || {});
  /* Site root, derived from this script's own URL, so paths work at a domain root (local dev server)
     and under a subpath such as GitHub Pages /partklo-preview/, including from /admin/. */
  var BASE = (function () {
    var list = document.querySelectorAll('script[src]');
    for (var i = 0; i < list.length; i++) {
      var src = list[i].getAttribute("src") || "";
      if (/(^|\/)assets\/js\/app\.js([?#]|$)/.test(src)) return new URL(src, document.baseURI).href.replace(/assets\/js\/app\.js([?#].*)?$/, "");
    }
    return new URL("./", document.baseURI).href;
  })();
  P.url = function (p) {
    p = String(p == null ? "" : p);
    if (!p || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(p)) return p;
    return BASE + p.replace(/^(?:\.?\/)+/, "");
  };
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
  P.config = function () { return cfgP || (cfgP = fetch(P.url("config/site_config.json"), { cache: "no-store" }).then(function (r) { return r.json(); })); };
  /* Item 15: strict A/B/C guard. A listing is valid only if part_type is exactly "A", "B" or "C"
     and is consistent with condition (A/B = new, C = used). Never inferred, defaulted or converted. */
  P.strictType = function (it) {
    if (!it) return "";
    var pt = it.part_type, c = it.condition;
    if (pt !== "A" && pt !== "B" && pt !== "C") return "";
    if ((pt === "A" || pt === "B") && c === "new") return pt;
    if (pt === "C" && c === "used") return pt;
    return "";
  };
  P.isConsistent = function (it) { return !!P.strictType(it); };
  P.catalog = function () {
    return catP || (catP = fetch(P.url("data/catalog.public.json"), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("catalog"); return r.json(); }).then(function (d) {
      P.catalogError = false;
      var all = d.items || [], ok = all.filter(function (i) { return P.isConsistent(i) && (!P.channelsValid || P.channelsValid(i)); });
      P.withheldCount = all.length - ok.length;
      if (P.withheldCount) console.warn("Partklo: " + P.withheldCount + " listing(s) withheld: part_type missing/invalid or conflicts with condition.");
      return ok;
    }).catch(function () { P.catalogError = true; catP = null; return []; }));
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

  /* ---------- chassis number (VIN) decode: public info only (WMI make + 10th-character model year). Client-side only; never stored or sent. ---------- */
  P.WMI = {
    "Toyota": ["JTD", "JTE", "JTF", "JTG", "JTK", "JTM", "JTN", "JTL", "JT1", "JT2", "JT3", "JT4", "JT6", "JTB", "4T1", "4T3", "4TA", "5TB", "5TD", "5TE", "5TF", "5YF", "2T1", "2T3", "3TM", "6T1", "MR0", "MR1", "SB1", "NMT", "AHT", "LTV", "MBJ", "PN1", "PN2", "RKL", "TW1", "8AJ", "9BR", "MHF", "WZ1", "3TY", "7A4", "4T4"],
    "Lexus": ["JTH", "JTJ"],
    "Nissan": ["JN1", "JN3", "JN6", "JN8", "JNA", "JNB", "JNC", "1N4", "1N6", "3N1", "5N1", "SJN", "VSK", "MNT", "MDH", "VWA", "3N6", "3N8", "ADN", "JPC"],
    "Infiniti": ["JNK", "JNR", "5N3"],
    "Honda": ["JHM", "JH4", "JHL", "JHG", "1HG", "2HG", "2HK", "5FN", "5J6", "5J8", "19X", "7FA", "SHH", "SHS", "MRH", "LVH", "MAK", "MHR", "3CZ", "JHF"],
    "Hyundai": ["KMH", "KMJ", "5NP", "5NM", "TMA"],
    "Kia": ["KNA", "KNC", "KND", "KNE", "U5Y", "U6Y", "5XY", "3KP"],
    "Mitsubishi": ["JA3", "JA4", "JA7", "JMB", "JMY", "JMZ", "MMB", "MMA", "MMC", "JMA"],
    "Ford": ["1FA", "1FB", "1FC", "1FD", "1FM", "1FT", "1ZV", "2FA", "3FA", "WF0", "MAJ", "MNB", "6FP", "AFA", "VS6", "NM0"],
    "Chevrolet/GM": ["1G1", "1GC", "1GN", "1GB", "1GT", "2G1", "3G1", "KL1", "KL7", "6G1", "8AG", "9BG", "J8B"],
    "Mercedes-Benz": ["WDB", "WDC", "WDD", "WDF", "WMX", "W1K", "W1N", "W1V", "4JG", "55S", "W1W"],
    "BMW": ["WBA", "WBS", "WBX", "WBY", "4US", "5UX", "5YM", "3MW", "PM1", "WB1", "WB3", "WB5"],
    "Mazda": ["JM1", "JM3", "JM7", "3MZ", "4F2", "JMZ"],
    "Volkswagen": ["WVW", "WV1", "WV2", "WVG", "3VW", "1VW", "9BW", "AAV"],
    "Audi": ["WAU", "WA1", "TRU", "WUA"],
    "Suzuki": ["JS2", "JS3", "TSM", "MA3", "MHY"],
    "Land Rover": ["SAL"],
    "Jeep": ["1J4", "1J8", "1C4"],
    "Porsche": ["WP0", "WP1"]
  };
  P.wmiMake = function (v) {
    var w = P.normVin(v).slice(0, 3), hit = null;
    Object.keys(P.WMI).forEach(function (mk) { if (!hit && P.WMI[mk].indexOf(w) >= 0) hit = mk; });
    return hit;
  };
  /* 10th character -> possible model years (cycle repeats every 30 years; letters I, O, Q, U, Z and digit 0 are not used). */
  P.vinYears = function (v) {
    var c = P.normVin(v).charAt(9), codes = "ABCDEFGHJKLMNPRSTVWXY123456789", i = codes.indexOf(c);
    if (i < 0) return [];
    var y1 = 1980 + i, out = [y1], y2 = y1 + 30;
    if (y2 <= new Date().getFullYear() + 1) out.push(y2);
    return out;
  };
  P.makeMatches = function (decoded, make) {
    if (!decoded || !make) return false;
    var a = decoded.toLowerCase(), b = String(make).toLowerCase();
    if (a === "chevrolet/gm") return /chevrolet|chevy|\bgm\b|gmc/.test(b);
    return a === b;
  };
  P.waBase = "https://wa.me/971528352776";

  /* ---------- vehicle search (make / model / year from listing data) ---------- */
  P.vehicleOptions = function (items) {
    var makes = Array.from(new Set(items.map(function (i) { return i.make; }).filter(Boolean))).sort();
    function models(make) { return Array.from(new Set(items.filter(function (i) { return !make || i.make === make; }).map(function (i) { return i.model; }).filter(Boolean))).sort(); }
    function yearsFor(make, model) {
      var ys = {};
      items.forEach(function (i) {
        if (make && i.make !== make) return;
        if (model && i.model !== model) return;
        if (!i.year_from) return;
        var a = +i.year_from, b = +(i.year_to || i.year_from);
        for (var y = a; y <= b && y - a < 80; y++) ys[y] = 1;
      });
      return Object.keys(ys).map(Number).sort(function (a, b) { return b - a; });
    }
    return { makes: makes, models: models, years: yearsFor("", ""), yearsFor: yearsFor };
  };
  P.fillSelect = function (sel, values, all) {
    if (!sel) return;
    var cur = sel.value;
    sel.innerHTML = '<option value="">' + (all || "—") + "</option>" + values.map(function (v) { return '<option value="' + esc(v) + '">' + esc(v) + "</option>"; }).join("");
    if (values.map(String).indexOf(String(cur)) >= 0) sel.value = cur;
  };

  /* ---------- badges / cards ---------- */
  P.partTypeLabel = function (it) {
    var pt = P.strictType(it);
    if (pt === "A") return T("A · Genuine / OEM", "A · أصلي وكالة");
    if (pt === "B") return T("B · Commercial Aftermarket", "B · بديل تجاري قانوني");
    if (pt === "C") return T("C · Used", "C · مستعمل");
    return T("Part type not verified — listing withheld", "نوع القطعة غير موثّق — العرض محجوب");
  };
  P.usedCondWords = function (it) {
    if (it && (it.used_condition_en || it.used_condition_ar)) return [it.used_condition_en || it.used_condition_ar, it.used_condition_ar || it.used_condition_en];
    var map = { A: ["Excellent", "ممتازة"], B: ["Fair", "متوسطة"], C: ["Poor", "ضعيفة"] };
    return map[String((it && it.grade) || "").toUpperCase()] || null;
  };
  P.usedCondLabel = function (it) {
    var v = P.usedCondWords(it);
    return v ? T("Condition: " + v[0], "حالة: " + v[1]) : "";
  };
  P.condBadges = function (it, big) {
    var c = big ? " badge-lg" : "";
    var pt = P.strictType(it);
    if (!pt) return '<span class="badge badge-sample' + c + '">' + T("Part type not verified — listing withheld", "نوع القطعة غير موثّق — العرض محجوب") + "</span>";
    if (pt === "C") {
      var uc = P.usedCondLabel(it);
      return '<span class="badge badge-used' + c + '">C · Used / مستعمل</span>' +
        (uc ? '<span class="badge badge-grade' + c + '">' + uc + "</span>" : "");
    }
    return '<span class="badge badge-new' + c + '">' + P.partTypeLabel(it) + "</span>";
  };
  /* Item 14: part number + serial / stamped code shown beside the part photo. */
  P.codesBlock = function (it, cls) {
    var code = String((it && it.serial_or_stamped_code) || "").trim();
    return '<div class="part-codes ' + (cls || "") + '" data-part-codes>' +
      '<div class="part-code-row"><span>' + T("Part No.", "رقم القطعة") + '</span><b class="mono ltr">' + esc(it.part_number || "—") + "</b></div>" +
      '<div class="part-code-row"><span>' + T("Serial / stamped code on the part", "الرقم التسلسلي / الكود المحفور على القطعة") + '</span>' +
      (code ? '<b class="mono ltr">' + esc(code) + "</b>" : '<b class="faint">' + T("Not stamped / not provided by supplier", "غير محفور / لم يوفّره المورد") + "</b>") + "</div>" +
      (it.is_sample ? '<div class="part-code-note faint">' + T("Sample data — pre-launch", "بيانات تجريبية للتوضيح فقط") + "</div>" : "") +
      "</div>";
  };
  P.sampleBadge = function (it) { return it.is_sample ? '<span class="badge badge-sample">SAMPLE / عيّنة</span>' : ""; };
  P.money = function (n) { return "AED " + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }); };
  P.years = function (it) { return it.year_from ? (it.year_from + (it.year_to && it.year_to !== it.year_from ? "–" + it.year_to : "")) : ""; };
  P.photo = function (it, i) { return P.url((it.photo_urls && it.photo_urls[i]) || "assets/img/photo-slot.svg"); };
  P.vinRow = function (it) {
    if (!it.chassis_display) return "";
    return '<div class="vin-row">' + T("Chassis No. (VIN)", "رقم الشاصي") + ': <span class="mono ltr">' + esc(it.chassis_display) + "</span></div>";
  };
  P.card = function (it) {
    var name = P.pick(it.name_en, it.name_ar);
    var href = P.url("part.html?id=" + encodeURIComponent(it.id));
    return '<article class="card' + (it.condition === "used" ? " is-used" : "") + '" data-id="' + esc(it.id) + '">' +
      '<a class="card-media" href="' + href + '" tabindex="-1" aria-hidden="true"><img loading="lazy" src="' + esc(P.photo(it, 0)) + '" alt=""><div class="badges">' + P.sampleBadge(it) + "</div></a>" +
      '<div class="card-body"><div class="badges">' + P.condBadges(it) + "</div>" +
      '<h3 class="card-title"><a href="' + href + '">' + esc(name) + "</a></h3>" +
      '<div class="meta"><span>' + T("Part No.", "رقم القطعة") + ': <b class="mono ltr">' + esc(it.part_number) + "</b></span>" +
      "<span>" + esc([it.make, it.model].filter(Boolean).join(" ")) + (P.years(it) ? ' · <span class="ltr">' + P.years(it) + "</span>" : "") + "</span>" +
      ((it.brand || it.country_of_origin) ? "<span>" + (it.brand ? T("Brand: ", "العلامة: ") + "<b>" + esc(it.brand) + "</b>" : "") + (it.brand && it.country_of_origin ? " · " : "") + (it.country_of_origin ? T("Origin: ", "المنشأ: ") + esc(it.country_of_origin) : "") + "</span>" : "") +
      "</div>" +
      (it.condition === "used" ? P.vinRow(it) : "") +
      '<div class="card-foot"><div class="price">' + P.money(it.retail_price_aed || it.price_aed) + ' <small>' + T("retail per piece", "تجزئة للقطعة") + "</small>" + (it.is_sample ? ' <small>' + T("sample price", "سعر تجريبي") + "</small>" : "") + "</div>" +
      '<button class="btn btn-ghost btn-sm" data-add="' + esc(it.id) + '">' + T("Add to cart", "أضف للسلة") + "</button></div>" +
      (it.stock_qty !== undefined && it.stock_qty !== null ? '<div class="faint stock-line" style="font-size:12.5px">' + T("Stock: ", "المخزون: ") + '<span class="ltr">' + (+it.stock_qty || 0) + "</span>" + (it.is_sample ? " · " + T("Sample data — pre-launch", "بيانات تجريبية للتوضيح فقط") : "") + "</div>" : "") +
      '<div class="wholesale-slot" data-wholesale-for="' + esc(it.id) + '"></div>' +
      (P.comparePick ? P.comparePick(it) : "") + "</div></article>";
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
    ["/index.html", "Home", "الرئيسية", "home"], ["/catalog.html", "Catalog", "الكتالوج", "catalog"], ["/heavy-equipment.html", "Heavy equipment", "قطع المعدات الثقيلة", "heavy"], ["/tires.html", "Tires", "الإطارات", "tires"],
    ["/how-it-works.html", "How it works", "كيف تعمل المنصة", "how-it-works"], ["/suppliers.html", "Suppliers", "المورّدون", "suppliers"],
    ["/about.html", "About", "من نحن", "about"], ["/contact.html", "Contact", "تواصل معنا", "contact"]
  ];
  function header(page) {
    var nav = NAV.map(function (n) {
      var cur = n[3] === page || (page === "catalog" && n[3] === "used" && /condition=used/.test(location.search) && false);
      if (page === "catalog" && /condition=used/.test(location.search)) cur = n[3] === "used"; 
      return '<a href="' + P.url(n[0]) + '"' + (cur ? ' aria-current="page"' : "") + ">" + T(n[1], n[2]) + "</a>";
    }).join("");
    return '<a class="skip" href="#main">' + T("Skip to content", "انتقل إلى المحتوى") + "</a>" +
      '<div class="devstrip">' + T("Development preview — not public. Listings are SAMPLE data. Payments are not live.", "نسخة تطوير — غير منشورة. القطع المعروضة بيانات تجريبية (عيّنة). الدفع غير مفعّل.") + "</div>" +
      '<header class="site-head"><div class="wrap head-bar">' +
      '<a class="brand" href="' + P.url("index.html") + '" aria-label="Partklo">' + LOGO + '<span class="name">Part<b>klo</b></span></a>' +
      '<nav class="nav" id="nav" aria-label="Main">' + nav + "</nav>" +
      '<div class="head-tools"><div class="lang" role="group" aria-label="Language"><button type="button" data-l="ar">ع</button><button type="button" data-l="en">EN</button></div>' +
      '<a class="cart-link" href="' + P.url("cart.html") + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg><span class="lbl">' + T("Cart", "السلة") + '</span><span class="cart-count">0</span></a>' +
      '<button class="menu-btn" type="button" aria-controls="nav" aria-expanded="false">' + T("Menu", "القائمة") + "</button></div></div></header>";
  }
  function footer(c) {
    return '<footer class="site-foot"><div class="wrap"><div class="foot-grid">' +
      '<div><a class="brand" href="' + P.url("index.html") + '" aria-label="Partklo">' + LOGO + '<span class="name">Part<b>klo</b></span></a>' +
      '<p class="muted" style="margin-top:12px;max-width:30em">' + T("An auto spare-parts marketplace from the UAE, connecting UAE suppliers with buyers. Pre-launch.", "منصة لقطع غيار السيارات من دولة الإمارات، تربط موردي القطع في الإمارات بالمشترين. قبل الإطلاق.") + "</p></div>" +
      "<div><h4>" + T("Marketplace", "المنصة") + '</h4><ul><li><a href="' + P.url("catalog.html") + '">' + T("Catalog", "الكتالوج") + '</a></li><li><a href="' + P.url("heavy-equipment.html") + '">' + T("Heavy equipment", "قطع المعدات الثقيلة") + '</a></li><li><a href="' + P.url("tires.html") + '">' + T("Tires", "الإطارات") + '</a></li><li><a href="' + P.url("compare.html") + '">' + T("Compare parts", "مقارنة القطع") + '</a></li><li><a href="' + P.url("catalog.html?condition=used") + '">' + T("Used parts", "قطع مستعملة") + '</a></li><li><a href="' + P.url("how-it-works.html") + '">' + T("How it works", "كيف تعمل المنصة") + '</a></li><li><a href="' + P.url("suppliers.html") + '">' + T("Become a supplier", "انضم كمورد") + '</a></li><li><a href="' + P.url("index.html#workshops") + '">' + T("For workshops", "للورش") + '</a></li><li><a href="' + P.url("carriers.html") + '">' + T("For shipping companies", "لشركات الشحن") + '</a></li><li><a href="' + P.url("supplier-portal.html") + '">' + T("Supplier portal (preview)", "بوابة المورّدين (معاينة)") + '</a></li><li><a href="' + P.url("about.html") + '">' + T("About", "من نحن") + "</a></li></ul></div>" +
      "<div><h4>" + T("Legal", "قانوني") + '</h4><ul><li><a href="' + P.url("terms.html") + '">' + T("Terms", "الشروط") + '</a></li><li><a href="' + P.url("privacy.html") + '">' + T("Privacy", "الخصوصية") + '</a></li><li><a href="' + P.url("returns.html") + '">' + T("Returns", "الاسترجاع") + '</a></li><li><a href="' + P.url("payment-method.html") + '">' + T("How payment works", "طريقة الدفع") + '</a></li><li><a href="' + P.url("about.html#licence") + '">' + T("Trade licence", "الرخصة التجارية") + "</a></li></ul></div>" +
      "<div><h4>" + T("Contact", "تواصل") + '</h4><ul><li><a class="ltr" href="mailto:' + esc(c.contact.email) + '">' + esc(c.contact.email) + '</a></li><li><a class="ltr" href="' + esc(c.contact.whatsapp_link) + '" rel="noopener noreferrer" target="_blank">WhatsApp ' + esc(c.contact.whatsapp_display) + "</a></li></ul></div>" +
      '</div><div class="foot-bottom"><span>© <span class="ltr">2026</span> Partklo</span><span>' + T("Development preview · sample data · payments not live", "نسخة تطوير · بيانات تجريبية · الدفع غير مفعّل") + "</span></div></div></footer>";
  }

  /* Static preview: the config can arrive before <body> is parsed, so wait for the document too. */
  var domReady = document.readyState === "loading" ? new Promise(function (res) { document.addEventListener("DOMContentLoaded", res); }) : Promise.resolve();
  P.ready = Promise.all([P.config(), domReady]).then(function (a) { return a[0]; }).then(function (c) {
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
    P.initMobileFilters();
    if (page !== "admin") P.addWhatsAppFab(page);
    return c;
  });

  /* ---------- mobile collapsible filter drawer (<= 960px) ---------- */
  P.initMobileFilters = function () {
    document.querySelectorAll(".cat-layout > form.filters").forEach(function (form) {
      if (form.dataset.mobileDrawerInit) return;
      form.dataset.mobileDrawerInit = "1";
      var fid = form.id || ("filters-" + Math.random().toString(36).slice(2, 7));
      form.id = fid;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mobile-filter-toggle";
      btn.setAttribute("aria-controls", fid);
      btn.setAttribute("aria-expanded", "false");
      function activeCount() {
        var n = 0;
        form.querySelectorAll("input[type=text], input[type=search], select").forEach(function (el) {
          if (el.offsetParent === null && !form.classList.contains("is-mobile-collapsed")) return;
          if (String(el.value || "").trim()) n++;
        });
        return n;
      }
      function renderBtn() {
        var open = !form.classList.contains("is-mobile-collapsed");
        var cnt = activeCount();
        btn.setAttribute("aria-expanded", String(open));
        btn.innerHTML = '<span class="mft-lbl"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18M6 12h12M10 18h4"/></svg>' +
          (open ? T("Hide filters", "إخفاء الفلاتر") : T("Search & filters", "البحث والفلاتر")) +
          (cnt ? ' <span class="mft-badge">' + cnt + "</span>" : "") + '</span><span class="mft-chev" aria-hidden="true">' + (open ? "▴" : "▾") + "</span>";
      }
      form.classList.add("is-mobile-collapsed");
      form.parentNode.insertBefore(btn, form);
      btn.addEventListener("click", function () {
        form.classList.toggle("is-mobile-collapsed");
        renderBtn();
      });
      form.addEventListener("input", renderBtn);
      form.addEventListener("change", renderBtn);
      form.addEventListener("click", function (e) { if (e.target.closest("[id$=reset]")) setTimeout(renderBtn, 30); });
      document.addEventListener("partklo:lang", renderBtn);
      setTimeout(renderBtn, 120);
      renderBtn();
    });
  };

  /* ---------- floating WhatsApp button (public pages only) ---------- */
  P.waPart = null;
  P.waHref = function () {
    var base = (P.cfg && P.cfg.contact && P.cfg.contact.whatsapp_link) || P.waBase;
    if (!P.waPart) return base;
    var name = P.pick(P.waPart.en, P.waPart.ar);
    var id = P.waPart.id || new URLSearchParams(location.search).get("id");
    var url = location.origin + location.pathname + (id ? "?id=" + encodeURIComponent(id) : "");
    var msg = P.lang() === "ar" ? "مرحبا، أستفسر عن: " + name + " " + url : "Hello, I'm asking about: " + name + " " + url;
    return base + "?text=" + encodeURIComponent(msg);
  };
  P.updateWhatsAppFab = function () {
    var a = document.querySelector(".wa-fab"); if (!a) return;
    a.href = P.waHref();
    a.setAttribute("aria-label", P.lang() === "ar" ? "تواصل معنا عبر الواتساب" : "Chat with us on WhatsApp");
  };
  P.addWhatsAppFab = function (page) {
    if (document.querySelector(".wa-fab")) return;
    var a = document.createElement("a");
    a.className = "wa-fab" + (page === "cart" || page === "checkout" || page === "part" ? " wa-fab-raised" : "");
    a.target = "_blank"; a.rel = "noopener noreferrer";
    a.innerHTML = '<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" fill="currentColor"><path d="M16 3C8.8 3 3 8.8 3 16c0 2.3.6 4.5 1.8 6.5L3 29l6.7-1.8c1.9 1 4.1 1.6 6.3 1.6 7.2 0 13-5.8 13-13S23.2 3 16 3zm0 23.6c-2 0-3.9-.5-5.6-1.5l-.4-.2-4 1 1.1-3.9-.3-.4C5.7 19.9 5.1 18 5.1 16 5.1 10 10 5.1 16 5.1S26.9 10 26.9 16 22 26.6 16 26.6zm6-8.1c-.3-.2-1.9-1-2.2-1.1-.3-.1-.5-.2-.7.2s-.8 1.1-1 1.3-.4.2-.7.1c-.3-.2-1.4-.5-2.7-1.7-1-.9-1.7-2-1.9-2.3-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.3.3-.5.1-.2.1-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.1 1.1-1.1 2.7s1.2 3.1 1.3 3.3c.2.2 2.3 3.5 5.6 4.9 2.1.9 2.9 1 3.9.8.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.2-.6-.4z"/></svg><span class="wa-fab-lbl">' + T("WhatsApp", "واتساب") + "</span>";
    a.addEventListener("click", function () { a.href = P.waHref(); });
    a.addEventListener("auxclick", function () { a.href = P.waHref(); });
    document.body.appendChild(a);
    P.updateWhatsAppFab();
    document.addEventListener("partklo:lang", P.updateWhatsAppFab);
  };
})();
