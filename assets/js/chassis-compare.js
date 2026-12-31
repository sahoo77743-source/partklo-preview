/* Chassis lookup and parts comparison. DEVELOPMENT ONLY. Uses public catalog data. */
(function () {
  "use strict";
  var P = window.Partklo;
  if (!P) return;
  var T = P.T, esc = P.esc;
  var KEY = "partklo_dev_compare", MAX = 3;
  var memory = [], storageOk = true, notice = "";

  P.maskChassis = function (v) {
    v = P.normVin(v);
    return v ? v.slice(0, 11) + "••••••" : "";
  };
  P.chassisPrefixMatch = function (i, v) {
    if (!i.chassis_prefix) return false;
    var p = String(i.chassis_prefix).toUpperCase().slice(0, 11);
    v = String(v || "").toUpperCase();
    return v.indexOf(p) === 0 || (v.length < 17 && p.indexOf(v) === 0);
  };
  P.chassisCondition = function (it) {
    var pt = P.strictType(it);
    if (!pt) return P.partTypeLabel(it);
    if (pt === "C") return T("Used · C", "مستعمل · C");
    return T("New", "جديد") + " · " + P.partTypeLabel(it);
  };
  P.chassisDisclaimer = function () {
    return '<strong class="chassis-disclaimer">' + T("Preliminary match, confirm with Partklo", "متوافقة مبدئياً، تأكد مع Partklo") + "</strong>";
  };
  P.chassisMaskedHtml = function (v) {
    return '<p class="chassis-masked">' + T("Chassis No. (partly hidden): ", "رقم الشاصي (مخفي جزئياً): ") + '<b class="mono ltr">' + esc(P.maskChassis(v)) + "</b></p>";
  };
  P.chassisUnknown = function (v, older) {
    var wa = '<a class="ltr" target="_blank" rel="noopener noreferrer" href="' + esc((P.cfg && P.cfg.contact && P.cfg.contact.whatsapp_link) || P.waBase) + '">WhatsApp</a>';
    return '<div class="notice notice-warn"><div>' + P.chassisMaskedHtml(v) + '<p>' + T("We couldn't identify this chassis number. No listings are shown for it. Ask Partklo on WhatsApp", "لم نتمكن من التعرّف على رقم الشاصي هذا. لا تُعرض له أي قطع. اسأل Partklo عبر الواتساب") + " (" + wa + ").</p></div></div>";
  };
  function yearOk(i, y) { return !!(i.year_from && y >= i.year_from && y <= (i.year_to || i.year_from)); }
  P.chassisLookup = function (items, raw, older) {
    var v = P.normVin(raw);
    var active = items.filter(function (i) { return P.channel && P.inChannel(i, P.channel); });
    if (!v) return { state: "empty", items: [] };
    var check = P.validateVin(v, !!older);
    if (!check.ok) return { state: "invalid", items: [], error: check };
    var listed = active.filter(function (i) { return P.chassisPrefixMatch(i, v); });
    if (listed.length) return { state: "listed", items: listed };
    if (older) return { state: "unknown", items: [] };
    var mk = P.wmiMake(v), ys = P.vinYears(v);
    if (!mk || !ys.length) return { state: "unknown", items: [] };
    return {
      state: "decoded", make: mk, years: ys,
      items: active.filter(function (i) { return P.makeMatches(mk, i.make) && ys.some(function (y) { return yearOk(i, y); }); })
    };
  };

  function clean(a) {
    if (!Array.isArray(a)) return [];
    var out = [];
    a.forEach(function (id) {
      if (typeof id === "string" && id && id.length <= 100 && out.indexOf(id) < 0 && out.length < MAX) out.push(id);
    });
    return out;
  }
  function get() {
    if (!storageOk) return memory.slice();
    try { return clean(JSON.parse(localStorage.getItem(KEY) || "[]")); }
    catch (e) { return memory.slice(); }
  }
  function save(a) {
    memory = clean(a);
    try { localStorage.setItem(KEY, JSON.stringify(memory)); storageOk = true; }
    catch (e) { storageOk = false; }
    document.dispatchEvent(new CustomEvent("partklo:compare"));
  }
  function link(path) { return P.withChannel ? P.withChannel(P.url(path)) : P.url(path); }
  P.compare = {
    get: get,
    remove: function (id) { notice = ""; save(get().filter(function (x) { return x !== id; })); },
    clear: function () { notice = ""; save([]); },
    toggle: function (id, on) {
      var a = get(), idx = a.indexOf(id);
      notice = "";
      if (on && idx < 0) {
        if (a.length >= MAX) {
          notice = T("You can compare up to 3 parts. Remove one to add another.", "تقدر تقارن 3 قطع كحد أقصى. احذف قطعة عشان تضيف غيرها.");
        } else a.push(id);
      } else if (!on && idx >= 0) a.splice(idx, 1);
      save(a);
    }
  };
  P.comparePick = function (it) {
    var id = String(it.id), name = String(P.pick(it.name_en, it.name_ar) || "");
    return '<label class="compare-pick"><input type="checkbox" data-compare="' + esc(id) + '"' + (get().indexOf(id) >= 0 ? " checked" : "") + '>' +
      "<span>" + T("Compare", "قارن") + '<span class="sr-only"> — ' + esc(name) + "</span></span></label>";
  };

  function sync() {
    var a = get();
    document.querySelectorAll("[data-compare]").forEach(function (c) { c.checked = a.indexOf(c.getAttribute("data-compare")) >= 0; });
    var bar = document.getElementById("compare-bar");
    if (document.body.getAttribute("data-page") === "compare") {
      if (bar) bar.remove();
      document.body.classList.remove("has-compare-bar");
      return;
    }
    if (!a.length) {
      if (bar) bar.remove();
      document.body.classList.remove("has-compare-bar");
      return;
    }
    if (!bar) {
      bar = document.createElement("aside");
      bar.id = "compare-bar";
      bar.className = "compare-bar";
      document.body.appendChild(bar);
    }
    bar.setAttribute("aria-label", P.pick("Parts comparison", "مقارنة القطع"));
    var action = a.length >= 2
      ? '<a class="btn btn-primary btn-sm" id="compare-open" href="' + esc(link("compare.html")) + '">' + T("Compare now", "قارن الحين") + "</a>"
      : '<span class="compare-hint">' + T("Select one more part", "اختر قطعة ثانية") + "</span>";
    bar.innerHTML = '<div class="compare-bar-inner"><div class="compare-count" role="status">' +
      T("Compare ", "مقارنة ") + '<b class="ltr">' + a.length + "/3</b></div>" +
      (notice ? '<div class="compare-limit" role="alert">' + notice + "</div>" : "") +
      '<div class="compare-bar-actions">' + action +
      '<button type="button" class="btn btn-ghost btn-sm" id="compare-clear">' + T("Clear", "مسح") + "</button></div></div>";
    document.body.classList.add("has-compare-bar");
    resize();
  }
  function resize() {
    var bar = document.getElementById("compare-bar");
    if (bar) document.body.style.setProperty("--compare-h", Math.ceil(bar.getBoundingClientRect().height) + "px");
  }

  document.addEventListener("change", function (e) {
    var c = e.target;
    if (c && c.matches && c.matches("[data-compare]")) P.compare.toggle(c.getAttribute("data-compare"), c.checked);
  });
  document.addEventListener("click", function (e) {
    if (!e.target.closest) return;
    if (e.target.closest("#compare-clear")) P.compare.clear();
  });
  document.addEventListener("partklo:compare", sync);
  document.addEventListener("partklo:lang", sync);
  document.addEventListener("partklo:channel", sync);
  window.addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) document.dispatchEvent(new CustomEvent("partklo:compare")); });
  window.addEventListener("pageshow", sync);
  window.addEventListener("resize", resize);
  P.compareSync = function () {
    document.querySelectorAll("[data-compare]").forEach(function (c) { c.checked = get().indexOf(c.getAttribute("data-compare")) >= 0; });
  };

  function retail(it) {
    var n = it.retail_price_aed != null && it.retail_price_aed !== "" ? it.retail_price_aed : it.price_aed;
    return n != null && n !== "" && isFinite(Number(n)) ? '<span class="price ltr">' + P.money(n) + "</span>" : na();
  }
  function na() { return '<span class="faint">' + T("Not specified", "غير محدد") + "</span>"; }
  function text(v) { return v == null || v === "" ? na() : esc(v); }

  P.renderComparePage = function () {
    var root = document.getElementById("compare-root");
    if (!root) return;
    var all = [], destination = "", quotes = {}, seq = 0, loaded = false;

    function selected() {
      return get().map(function (id) { return all.filter(function (i) { return String(i.id) === id; })[0]; })
        .filter(function (i) { return i && P.channel && P.inChannel(i, P.channel); });
    }
    function qkey(it) { return P.channel + "|" + destination + "|" + it.id; }

    function delivery(it) {
      var ch = P.channel;
      if (ch !== "local_uae") {
        return T("Not calculated for this channel. Confirm with Partklo.", "غير محسوب لهذا القسم. تأكد مع Partklo.");
      }
      if (!it.local_delivery) return T("Delivery estimate not available", "تقدير التوصيل غير متوفر");
      if (!destination) return T("Choose a delivery emirate", "اختر إمارة التوصيل");
      var q = quotes[qkey(it)];
      if (!q || q.loading) return T("Calculating delivery…", "جارٍ حساب التوصيل…");
      if (q.error || !q.data) return T("Delivery estimate not available", "تقدير التوصيل غير متوفر");
      return '<b class="ltr">' + P.money(q.data.fee) + "</b><br><small class=\"faint\">" +
        esc(P.pick(q.data.en, q.data.ar)) + "</small>";
    }

    function loadQuotes() {
      if (P.channel !== "local_uae" || !destination) return;
      var list = selected();
      if (list.length < 2) return;
      list.forEach(function (it) {
        if (!it.local_delivery) return;
        var k = qkey(it);
        if (quotes[k]) return;
        quotes[k] = { loading: true };
        P.localShipmentsQuote([{ part_id: it.id, quantity: 1 }], destination, {})
          .then(function (r) {
            var d = r && r.data;
            if (!r || r.status !== 200 || !d || !d.ok || d.delivery_total_aed == null) {
              quotes[k] = { error: true };
            } else {
              var experimental = !!d.experimental_estimate_used;
              quotes[k] = { data: {
                fee: d.delivery_total_aed,
                en: experimental ? "Experimental estimate for one part" : "Estimated delivery for one part",
                ar: experimental ? "تقدير تجريبي لقطعة واحدة" : "تقدير التوصيل لقطعة واحدة"
              } };
            }
          })
          .catch(function () { quotes[k] = { error: true }; })
          .then(function () {
            document.querySelectorAll("[data-compare-delivery]").forEach(function (el) {
              var current = selected().filter(function (x) { return String(x.id) === el.getAttribute("data-compare-delivery"); })[0];
              if (current) el.innerHTML = delivery(current);
            });
          });
      });
    }

    function draw() {
      if (!loaded) return;
      if (P.catalogError) {
        root.innerHTML = '<div class="empty" role="alert">' + T("The catalog could not be loaded.", "تعذّر تحميل الكتالوج.") + "</div>";
        return;
      }
      var ids = get(), list = selected(), hidden = ids.length - list.length;
      var catalog = '<a class="btn btn-ghost" href="' + esc(link("catalog.html")) + '">' + T("Back to catalog", "العودة إلى الكتالوج") + "</a>";
      var h = '<div class="compare-top">' + P.channelBadge() + catalog + "</div>";
      if (hidden) {
        h += '<div class="notice notice-warn compare-hidden"><div><p>' +
          T("Some selected parts are not available in the current channel and are not shown.", "بعض القطع المختارة غير متاحة في القسم الحالي، لذلك لا تظهر.") + "</p>" +
          '<button type="button" class="btn btn-ghost btn-sm" data-compare-remove-hidden>' + T("Remove unavailable parts", "احذف القطع غير المتاحة") + "</button></div></div>";
      }
      if (list.length < 2) {
        h += '<div class="empty compare-empty"><p>' + T("Select 2–3 parts from the catalog to compare them.", "اختر قطعتين أو 3 قطع من الكتالوج للمقارنة.") + "</p>";
        if (list.length === 1) {
          var one = list[0];
          h += '<p>' + esc(P.pick(one.name_en, one.name_ar)) + ' <button type="button" class="btn btn-ghost btn-sm" data-compare-remove="' + esc(one.id) + '">' + T("Remove", "حذف") + "</button></p>";
        }
        h += "</div>";
        root.innerHTML = h;
        return;
      }
      if (P.channel === "local_uae") {
        h += '<div class="field compare-destination"><label for="compare-emirate">' + T("Delivery emirate", "إمارة التوصيل") + '</label><select id="compare-emirate"><option value="">' +
          esc(P.pick("Choose an emirate", "اختر الإمارة")) + "</option>" +
          P.EMIRATES.map(function (e) { return '<option value="' + esc(e[0]) + '"' + (destination === e[0] ? " selected" : "") + ">" + esc(P.pick(e[1], e[2])) + "</option>"; }).join("") +
          "</select></div>";
      }
      var rows = [
        ["Retail price per piece", "سعر التجزئة للقطعة", retail],
        ["Condition / grade", "الحالة / التصنيف", function (it) {
          var w = it.condition === "used" ? P.usedCondWords(it) : null;
          return P.chassisCondition(it) + (w ? "<br>" + T("Condition: ", "الحالة: ") + esc(P.pick(w[0], w[1])) : "");
        }],
        ["Brand", "العلامة التجارية", function (it) { return text(it.brand); }],
        ["Country of origin", "بلد المنشأ", function (it) { return text(it.country_of_origin); }],
        ["Source", "المصدر", function (it) {
          var d = it.local_delivery;
          return d ? text(P.pick(d.supplier_emirate_en, d.supplier_emirate_ar)) : na();
        }],
        ["Compatibility", "التوافق", function (it) {
          var veh = [it.make, it.model].filter(Boolean).join(" ");
          return (veh ? esc(veh) : na()) + (P.years(it) ? ' · <span class="ltr">' + esc(P.years(it)) + "</span>" : "") +
            '<br><small class="faint">' + T("Preliminary match, confirm with Partklo", "متوافقة مبدئياً، تأكد مع Partklo") + "</small>";
        }],
        ["Availability", "التوفر", function (it) {
          return it.in_stock ? T("In stock per supplier's last update", "متوفر حسب آخر تحديث من المورد") : T("Out of stock", "غير متوفر");
        }],
        ["Delivery estimate", "تقدير التوصيل", delivery]
      ];
      h += '<p class="compare-scroll-hint faint">' + T("Swipe horizontally to see all selected parts.", "اسحب أفقياً لعرض كل القطع المختارة.") + "</p>" +
        '<div class="compare-scroll" role="region" tabindex="0" aria-label="' + esc(P.pick("Parts comparison table", "جدول مقارنة القطع")) + '">' +
        '<table class="compare-table"><caption class="sr-only">' + esc(P.pick("Parts comparison", "مقارنة القطع")) + '</caption><thead><tr><th scope="col">' + T("Part", "القطعة") + "</th>" +
        list.map(function (it) {
          var name = String(P.pick(it.name_en, it.name_ar) || "");
          return '<th scope="col"><img class="compare-photo" src="' + esc(P.photo(it, 0)) + '" alt=""><a href="' + esc(link("part.html?id=" + encodeURIComponent(it.id))) + '">' + esc(name) + '</a><div class="compare-number"><span class="mono ltr">' + esc(it.part_number) + "</span></div>" +
            '<button type="button" class="btn btn-ghost btn-sm" data-compare-remove="' + esc(it.id) + '" aria-label="' + esc(P.pick("Remove ", "حذف ") + name) + '">' + T("Remove", "حذف") + "</button></th>";
        }).join("") + "</tr></thead><tbody>" +
        rows.map(function (r, idx) {
          return '<tr><th scope="row">' + T(r[0], r[1]) + "</th>" + list.map(function (it) {
            return "<td" + (idx === rows.length - 1 ? ' data-compare-delivery="' + esc(it.id) + '"' : "") + ">" + r[2](it) + "</td>";
          }).join("") + "</tr>";
        }).join("") + "</tbody></table></div>" +
        '<p class="faint" style="margin-top:16px">' + (list.some(function (it) { return it.is_sample; }) ? T("Sample data — pre-launch. ", "بيانات تجريبية — قبل الإطلاق. ") : "") +
        T("Delivery is estimated separately for one of each part.", "يُحسب تقدير التوصيل لكل قطعة على حدة.") + "</p>" +
        '<button type="button" class="btn btn-ghost" id="compare-page-clear">' + T("Clear comparison", "مسح المقارنة") + "</button>";
      root.innerHTML = h;
      loadQuotes();
    }

    root.addEventListener("click", function (e) {
      var rm = e.target.closest("[data-compare-remove]");
      if (rm) { P.compare.remove(rm.getAttribute("data-compare-remove")); return; }
      if (e.target.closest("[data-compare-remove-hidden]")) {
        var visible = selected().map(function (i) { return String(i.id); });
        save(visible);
        return;
      }
      if (e.target.closest("#compare-page-clear")) P.compare.clear();
    });
    root.addEventListener("change", function (e) {
      if (e.target.id === "compare-emirate") {
        destination = e.target.value;
        document.querySelectorAll("[data-compare-delivery]").forEach(function (el) {
          var it = selected().filter(function (x) { return String(x.id) === el.getAttribute("data-compare-delivery"); })[0];
          if (it) el.innerHTML = delivery(it);
        });
        loadQuotes();
      }
    });
    document.addEventListener("partklo:compare", draw);
    document.addEventListener("partklo:lang", draw);
    P.catalog().then(function (items) { all = items; loaded = true; draw(); sync(); });
  };

  function init() { sync(); }
  P.ready.then(function () {
    init();
    if (document.body.getAttribute("data-page") === "compare") P.renderComparePage();
  });
})();
