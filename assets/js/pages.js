/* Page renderers. DEVELOPMENT ONLY. */
(function () {
  "use strict";
  var P = window.Partklo, T = P.T, esc = P.esc;
  var pages = {};
  function $(s, r) { return (r || document).querySelector(s); }
  function rerenderOnLang(fn) { document.addEventListener("partklo:lang", fn); }

  pages.home = function () {
    P.catalog().then(function (items) {
      var el = $("#featured"); if (!el) return;
      var pick = items.filter(function (i) { return i.condition === "used"; }).slice(0, 2).concat(items.filter(function (i) { return i.condition === "new"; }).slice(0, 2));
      function draw() { el.innerHTML = pick.length ? pick.map(P.card).join("") : '<div class="empty">' + T("No sample listings loaded.", "لا توجد قطع تجريبية.") + "</div>"; }
      draw(); rerenderOnLang(draw);
    });
    var cats = $("#cats");
    if (cats) cats.innerHTML = P.CATS.slice(0, 8).map(function (c) {
      return '<a class="cat-tile" href="' + P.url("catalog.html?category=" + c[0]) + '"><span class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg></span>' + T(c[1], c[2]) + "</a>";
    }).join("");
    var f = $("#hero-search");
    if (f) f.addEventListener("submit", function (e) { e.preventDefault(); location.href = P.url("catalog.html?q=" + encodeURIComponent($("#hero-q").value.trim())); });
    var vf = $("#vehicle-search");
    if (vf) P.catalog().then(function (items) {
      var opts = P.vehicleOptions(items);
      function fillModels() { P.fillSelect($("#v-model"), opts.models($("#v-make").value)); }
      P.fillSelect($("#v-make"), opts.makes);
      fillModels();
      P.fillSelect($("#v-year"), opts.years);
      $("#v-make").addEventListener("change", fillModels);
      vf.addEventListener("submit", function (e) {
        e.preventDefault();
        var msg = $("#v-vin-msg"), vin = P.normVin($("#v-vin").value);
        msg.innerHTML = "";
        var older = $("#v-vin-older") && $("#v-vin-older").checked;
        if (vin) { var r = P.validateVin(vin, !!older); if (!r.ok) { msg.innerHTML = '<span class="err-text">' + T(r.en, r.ar) + "</span>"; return; } }
        var p = new URLSearchParams();
        if ($("#v-make").value) p.set("make", $("#v-make").value);
        if ($("#v-model").value) p.set("model", $("#v-model").value);
        if ($("#v-year").value) p.set("year", $("#v-year").value);
        /* The chassis number goes in the URL fragment (#), which browsers do not send to the server. */
        var frag = "";
        if (vin) frag = "#vin=" + encodeURIComponent(vin) + (older ? "&older=1" : "");
        location.href = P.url("catalog.html" + (p.toString() ? "?" + p.toString() : "") + frag);
      });
    });
  };

  function normQuery(s) {
    return String(s || "").toLowerCase()
      .replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
      .replace(/[ً-ْ]/g, "");
  }
  function normPart(s) { return String(s || "").replace(/[\s\-_.\/]/g, "").toUpperCase(); }

  pages.catalog = function () {
    var qs = new URLSearchParams(location.search);
    var hs = new URLSearchParams((location.hash || "").replace(/^#/, ""));
    var st = { q: qs.get("q") || "", category: qs.get("category") || "", make: qs.get("make") || "", model: qs.get("model") || "", year: qs.get("year") || "",
      condition: qs.get("condition") || "", partType: qs.get("type") || "", usedCond: "", brand: qs.get("brand") || "", sort: qs.get("sort") || "",
      vin: hs.get("vin") || "", older: hs.get("older") === "1", priceMode: qs.get("price") === "wholesale" ? "wholesale" : "piece" };
    var vinInfo = { state: "", make: "", years: [], source: false };
    $("#f-q").value = st.q; $("#f-vin").value = st.vin; $("#f-cond").value = st.condition;
    if ($("#f-vin-older")) $("#f-vin-older").checked = st.older;
    P.catalog().then(function (items) {
      if (P.catalogError) {
        $("#results").innerHTML = '<div class="empty" role="alert">' + T("The catalog could not be loaded.", "تعذّر تحميل الكتالوج.") +
          ' <button type="button" class="btn btn-ghost btn-sm" id="retry-catalog">' + T("Try again", "إعادة المحاولة") + "</button></div>";
        var retry = $("#retry-catalog");
        if (retry) retry.addEventListener("click", function () { location.reload(); });
        return;
      }
      var opts = P.vehicleOptions(items);
      var brands = Array.from(new Set(items.map(function (i) { return i.brand; }).filter(Boolean))).sort();
      P.fillSelect($("#f-make"), opts.makes);
      P.fillSelect($("#f-year"), opts.years);
      if ($("#f-brand")) P.fillSelect($("#f-brand"), brands);
      if (st.make && opts.makes.indexOf(st.make) < 0) st.make = "";
      $("#f-make").value = st.make;
      if ($("#f-brand") && st.brand && brands.indexOf(st.brand) >= 0) $("#f-brand").value = st.brand;
      if ($("#f-part-type") && st.partType) $("#f-part-type").value = st.partType;
      if ($("#f-sort")) $("#f-sort").value = st.sort;
      function fillModels() {
        P.fillSelect($("#f-model"), opts.models(st.make));
        if (st.model && opts.models(st.make).indexOf(st.model) < 0) st.model = "";
        $("#f-model").value = st.model;
      }
      fillModels();
      if (st.year && opts.years.map(String).indexOf(String(st.year)) < 0) {
        $("#f-year").insertAdjacentHTML("beforeend", '<option value="' + esc(st.year) + '">' + esc(st.year) + "</option>");
      }
      $("#f-year").value = st.year;
      function chips() {
        $("#chips").innerHTML = '<button class="chip" data-cat="" aria-pressed="' + (!st.category) + '">' + T("All", "الكل") + "</button>" +
          P.CATS.map(function (c) { return '<button class="chip" data-cat="' + c[0] + '" aria-pressed="' + (st.category === c[0]) + '">' + T(c[1], c[2]) + "</button>"; }).join("");
      }
      function yearOk(i, y) { return !!(i.year_from && y >= i.year_from && y <= (i.year_to || i.year_from)); }
      function sourceMatch(i, v) {
        if (!i.chassis_prefix) return false;
        var p = String(i.chassis_prefix).toUpperCase();
        return v.indexOf(p) === 0 || (v.length < 17 && p.indexOf(v) === 0);
      }
      function baseMatch(i) {
        var qn = normPart(st.q);
        var text = normQuery((i.name_en || "") + " " + (i.name_ar || "") + " " + (i.brand || "") + " " + (i.make || "") + " " + (i.model || ""));
        if (st.q && normPart(i.part_number).indexOf(qn) < 0 && text.indexOf(normQuery(st.q.trim())) < 0) return false;
        if (st.category && i.category !== st.category) return false;
        if (st.make && i.make !== st.make) return false;
        if (st.model && i.model !== st.model) return false;
        if (st.year && !yearOk(i, +st.year)) return false;
        if (st.condition && i.condition !== st.condition) return false;
        if (st.partType && i.part_type !== st.partType) return false;
        if (st.usedCond && i.used_condition !== st.usedCond) return false;
        if (st.brand && i.brand !== st.brand) return false;
        return true;
      }
      function vinNote() {
        var box = $("#vin-decode"); if (!box) return;
        var wa = '<a class="ltr" target="_blank" rel="noopener noreferrer" href="' + esc((P.cfg && P.cfg.contact && P.cfg.contact.whatsapp_link) || P.waBase) + '">WhatsApp</a>';
        if (vinInfo.state === "source") {
          box.innerHTML = '<div class="notice vin-read"><div><p>' + T("This chassis number matches the source vehicle of a used sample listing. It does not confirm that other parts fit your vehicle.", "رقم الشاصي هذا يطابق المركبة المصدر لقطعة مستعملة تجريبية. هذا لا يؤكد توافق القطع الأخرى مع مركبتك.") + "</p></div></div>";
        } else if (vinInfo.state === "decoded") {
          var ys = vinInfo.years.join(" / ");
          box.innerHTML = '<div class="notice vin-read"><div><p>' + T("Read from the chassis number: " + esc(vinInfo.make) + ", model year " + ys + ". This identifies the make and model year only, not confirmed fitment.", "المقروء من رقم الشاصي: " + esc(vinInfo.make) + "، سنة الصنع " + ys + ". هذا يحدد الماركة وسنة الصنع فقط، وليس تأكيداً للتوافق.") +
            (vinInfo.years.length > 1 ? " " + T("The model-year character repeats every 30 years, so both years are shown.", "رمز سنة الصنع يتكرر كل 30 سنة، لذلك تظهر السنتان.") : "") +
            "</p></div></div>";
        } else if (vinInfo.state === "unknown") {
          box.innerHTML = '<div class="notice notice-warn"><div><p>' + T("We couldn't identify this chassis number. No listings are shown for it. Ask Partklo on WhatsApp", "لم نتمكن من التعرّف على رقم الشاصي هذا. لا تُعرض له أي قطع. اسأل Partklo عبر الواتساب") + " (" + wa + ").</p></div></div>";
        } else if (vinInfo.state === "older") {
          box.innerHTML = '<div class="notice vin-read"><div><p>' + T("Older-vehicle chassis numbers are matched against the visible part of listed source chassis numbers.", "أرقام شاصي المركبات القديمة تُطابق الجزء الظاهر من أرقام شاصي المركبات المصدر المعروضة.") + "</p></div></div>";
        } else box.innerHTML = "";
      }
      function sortItems(res) {
        var out = res.slice();
        if (st.sort === "price-asc") out.sort(function (a, b) { return a.price_aed - b.price_aed; });
        else if (st.sort === "price-desc") out.sort(function (a, b) { return b.price_aed - a.price_aed; });
        else if (st.sort === "type") out.sort(function (a, b) { return String(a.part_type || "").localeCompare(String(b.part_type || "")); });
        return out;
      }
      function cardFor(it) {
        return P.card(it, st.priceMode);
      }
      function draw() {
        chips();
        var res = items.filter(baseMatch);
        var source = [];
        if (st.vin && vinInfo.state !== "invalid") {
          var v = P.normVin(st.vin);
          if (vinInfo.state === "unknown") res = [];
          else if (vinInfo.state === "source") {
            source = res.filter(function (i) { return sourceMatch(i, v); });
            res = res.filter(function (i) {
              if (source.indexOf(i) >= 0) return false;
              if (!vinInfo.make) return false;
              if (!P.makeMatches(vinInfo.make, i.make)) return false;
              return vinInfo.years.some(function (y) { return yearOk(i, y); });
            });
          } else if (vinInfo.state === "decoded") {
            res = res.filter(function (i) { return P.makeMatches(vinInfo.make, i.make) && vinInfo.years.some(function (y) { return yearOk(i, y); }); });
          } else if (vinInfo.state === "older" || (v && v.length !== 17)) {
            res = res.filter(function (i) { return sourceMatch(i, v); });
          }
        }
        res = sortItems(res);
        source = sortItems(source);
        var shown = source.length + res.length;
        $("#count").innerHTML = T(shown + " listing(s) — sample data", shown + " قطعة — بيانات تجريبية");
        var html = "";
        if (source.length) {
          html += '<h2 class="result-group">' + T("Listed from this source vehicle", "معروضة من هذه المركبة المصدر") + "</h2><div class=\"cards\">" + source.map(cardFor).join("") + "</div>";
          if (res.length) html += '<h2 class="result-group">' + T("Other sample listings for this make and model year", "قطع تجريبية أخرى لنفس الماركة وسنة الصنع") + "</h2>";
        }
        if (res.length) html += '<div class="cards">' + res.map(cardFor).join("") + "</div>";
        if (!shown) {
          html = '<div class="empty">' + T("No listings match these filters.", "لا توجد قطع تطابق هذه الفلاتر.") +
            ' <button type="button" class="btn btn-ghost btn-sm" data-reset-empty>' + T("Clear filters", "مسح الفلاتر") + "</button> " +
            '<a href="' + P.url("contact.html") + '">' + T("Ask Partklo", "اسأل Partklo") + "</a></div>";
        }
        $("#results").innerHTML = html;
        $("#page-title").innerHTML = st.condition === "used" ? T("Used parts", "قطع مستعملة") : T("Catalog", "الكتالوج");
        document.querySelectorAll("[data-price-mode]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-price-mode") === st.priceMode)); });
        vinNote();
      }
      function vinCheck() {
        var v = P.normVin($("#f-vin").value), msg = $("#vin-msg");
        var older = $("#f-vin-older") && $("#f-vin-older").checked;
        st.vin = v; st.older = !!older;
        vinInfo = { state: "", make: "", years: [], source: false };
        if (!v) { msg.innerHTML = ""; draw(); return; }
        if (older) {
          var ro = P.validateVin(v, true);
          if (!ro.ok) { msg.innerHTML = '<span class="err-text">' + T(ro.en, ro.ar) + "</span>"; vinInfo.state = "invalid"; draw(); return; }
          msg.innerHTML = "";
          vinInfo.state = "older";
          draw(); return;
        }
        if (v.length === 17) {
          var r = P.validateVin(v, false);
          if (!r.ok) { msg.innerHTML = '<span class="err-text">' + T(r.en, r.ar) + "</span>"; vinInfo.state = "invalid"; draw(); return; }
          msg.innerHTML = "";
          var listed = items.some(function (i) { return sourceMatch(i, v); });
          var mk = P.wmiMake(v), ys = P.vinYears(v);
          if (listed) {
            vinInfo.state = "source";
            vinInfo.make = mk || "";
            vinInfo.years = ys || [];
          } else if (!mk || !ys.length) {
            vinInfo.state = "unknown";
          } else {
            vinInfo.state = "decoded";
            vinInfo.make = mk; vinInfo.years = ys;
          }
          draw();
          return;
        }
        if (v.length > 17) msg.innerHTML = '<span class="err-text">' + T("Chassis number (VIN) must be exactly 17 characters", "رقم الشاصي يجب أن يكون 17 خانة بالضبط") + "</span>";
        else if (/[^A-Z0-9-]/.test(v)) msg.innerHTML = '<span class="err-text">' + T("Use letters and digits only", "استخدم حروفاً وأرقاماً فقط") + "</span>";
        else msg.innerHTML = '<span class="faint">' + T("Partial chassis numbers match the visible part of listed chassis numbers.", "الرقم الجزئي يطابق الجزء الظاهر من أرقام الشاصي المعروضة.") + "</span>";
        draw();
      }
      function resetAll() {
        st = { q: "", category: "", make: "", model: "", year: "", condition: "", partType: "", usedCond: "", brand: "", sort: "", vin: "", older: false, priceMode: st.priceMode };
        vinInfo = { state: "", make: "", years: [], source: false };
        HTMLFormElement.prototype.reset.call($("#filters"));
        fillModels(); P.fillSelect($("#f-year"), P.vehicleOptions(items).years);
        $("#vin-msg").innerHTML = ""; draw();
      }
      function readFilters(t) {
        if (t.id === "f-q") st.q = t.value;
        if (t.id === "f-make") { st.make = t.value; st.model = ""; fillModels(); }
        if (t.id === "f-model") st.model = t.value;
        if (t.id === "f-year") st.year = t.value;
        if (t.id === "f-cond") st.condition = t.value;
        if (t.id === "f-part-type") st.partType = t.value;
        if (t.id === "f-used") st.usedCond = t.value;
        if (t.id === "f-brand") st.brand = t.value;
        if (t.id === "f-sort") st.sort = t.value;
      }
      $("#filters").addEventListener("input", function (e) {
        var t = e.target;
        if (t.id === "f-vin" || t.id === "f-vin-older") return vinCheck();
        readFilters(t); draw();
      });
      $("#filters").addEventListener("change", function (e) {
        var t = e.target;
        if (t.id === "f-vin-older") return vinCheck();
        if (t.tagName === "SELECT") { readFilters(t); draw(); }
      });
      $("#filters").addEventListener("submit", function (e) { e.preventDefault(); });
      $("#reset").addEventListener("click", resetAll);
      $("#results").addEventListener("click", function (e) { if (e.target.closest("[data-reset-empty]")) resetAll(); });
      $("#chips").addEventListener("click", function (e) { var c = e.target.closest("[data-cat]"); if (!c) return; st.category = c.dataset.cat; draw(); });
      document.querySelectorAll("[data-price-mode]").forEach(function (b) {
        b.addEventListener("click", function () { st.priceMode = b.getAttribute("data-price-mode"); draw(); });
      });
      var ft = $("#filter-toggle");
      if (ft) ft.addEventListener("click", function () {
        var open = $("#filters").classList.toggle("filters-open");
        ft.setAttribute("aria-expanded", String(open));
      });
      rerenderOnLang(draw);
      if (st.vin) vinCheck(); else draw();
    });
  };

  pages.part = function () {
    var id = new URLSearchParams(location.search).get("id");
    P.catalog().then(function (items) {
      var root = $("#part");
      if (P.catalogError) {
        root.innerHTML = '<div class="empty" role="alert">' + T("The catalog could not be loaded.", "تعذّر تحميل الكتالوج.") + ' <button type="button" class="btn btn-ghost btn-sm" id="retry-catalog">' + T("Try again", "إعادة المحاولة") + "</button></div>";
        var retry = $("#retry-catalog"); if (retry) retry.addEventListener("click", function () { location.reload(); });
        return;
      }
      var it = items.filter(function (i) { return i.id === id; })[0];
      if (!it) { root.innerHTML = '<div class="empty">' + T("Listing not found.", "القطعة غير موجودة.") + ' <a href="' + P.url("catalog.html") + '">' + T("Back to catalog", "العودة إلى الكتالوج") + "</a></div>"; return; }
      var cur = 0, qty = 1;
      function draw() {
        var used = it.condition === "used";
        var photos = (it.photo_urls || []).map(P.url); while (photos.length < 2) photos.push("");
        var slots = photos.slice(0, Math.max(4, photos.length)); while (slots.length < 4) slots.push("");
        document.title = P.pick(it.name_en, it.name_ar) + " — Partklo (dev)";
        root.innerHTML =
          '<nav class="crumbs" aria-label="Breadcrumb" data-aria-en="Breadcrumb" data-aria-ar="مسار الصفحة"><a href="' + P.url("catalog.html") + '">' + T("Catalog", "الكتالوج") + "</a> / " + P.catName(it.category) + "</nav>" +
          '<div class="detail"><div><div class="gallery-main">' + (photos[cur] ? '<img src="' + esc(photos[cur]) + '" alt="' + esc(P.pick(it.name_en, it.name_ar)) + '">' : '<div class="slot-empty">' + T("Photo slot", "مكان صورة") + "</div>") + "</div>" +
          '<div class="thumbs">' + slots.map(function (p, i) { return '<button type="button" data-ph="' + i + '" aria-current="' + (i === cur) + '" aria-label="' + (P.lang() === "ar" ? "صورة " : "Photo ") + (i + 1) + '"' + (p ? "" : " disabled") + ">" + (p ? '<img src="' + esc(p) + '" alt="">' : '<span class="slot-empty">' + T("Photo slot " + (i + 1), "صورة " + (i + 1)) + "</span>") + "</button>"; }).join("") + "</div>" +
          (used ? '<p class="faint" style="margin-top:12px;font-size:13px">' + T("Used parts must have at least 2 photos of the actual part.", "القطع المستعملة لازم يكون لها صورتان على الأقل للقطعة نفسها.") + (it.is_sample ? " " + T("These are SAMPLE placeholder images.", "هذه صور توضيحية تجريبية.") : "") + "</p>" : "") +
          "</div><div>" +
          '<div class="badges" style="margin-bottom:12px">' + P.condBadges(it, true) + P.sampleBadge(it) + "</div>" +
          "<h1 style=\"font-size:clamp(26px,3.4vw,38px)\">" + esc(P.pick(it.name_en, it.name_ar)) + "</h1>" +
          '<div class="price" style="font-size:30px">' + P.money(it.retail_price_aed || it.price_aed) + (it.is_sample ? ' <small>' + T("sample price — example only", "سعر تجريبي — للتوضيح فقط") + "</small>" : "") + P.wholesaleHtml(it) + "</div>" +
          (used ? '<div class="cond-box"><h3>' + T("C · Used", "C · مستعمل") + (P.usedConditionLabel(it) ? " — " + P.usedConditionLabel(it) : "") + "</h3><p style=\"margin:0 0 6px\">" + esc(it.notes || "") + '</p><p class="faint" style="margin:0;font-size:13px">' + T("Used-part condition is shown in words: Excellent, Fair or Poor.", "حالة القطعة المستعملة تظهر بالكلمات: ممتازة أو متوسطة أو ضعيفة.") + "</p></div>" : "") +
          '<table class="spec"><tbody>' +
          "<tr><th>" + T("Part No.", "رقم القطعة") + '</th><td class="mono ltr">' + esc(it.part_number) + "</td></tr>" +
          "<tr><th>" + T("Make / model", "الماركة / الموديل") + "</th><td>" + esc([it.make, it.model].filter(Boolean).join(" ")) + "</td></tr>" +
          (P.years(it) ? "<tr><th>" + T("Years", "السنوات") + '</th><td class="ltr">' + P.years(it) + "</td></tr>" : "") +
          "<tr><th>" + T("Category", "الفئة") + "</th><td>" + P.catName(it.category) + "</td></tr>" +
          "<tr><th>" + T("Part type", "نوع القطعة") + "</th><td>" + P.partTypeLabel(it) + "</td></tr>" +
           (it.brand ? "<tr><th>" + T("Brand", "العلامة") + "</th><td>" + esc(it.brand) + "</td></tr>" : "") +
           (it.country_of_origin ? "<tr><th>" + T("Country of origin", "بلد الصنع") + "</th><td>" + esc(it.country_of_origin) + "</td></tr>" : "") +
           "<tr><th>" + T("Condition", "الحالة") + "</th><td>" + (used ? "Used / مستعمل" : "New / جديد") + "</td></tr>" +
          (it.chassis_display ? "<tr><th>" + T("Chassis No. (VIN)", "رقم الشاصي") + '</th><td><span class="mono ltr">' + esc(P.maskChassis(it.chassis_prefix || it.chassis_display)) + "</span>" + (P.cfg.show_full_vin ? "" : '<div class="faint" style="font-size:12.5px">' + T("Partly hidden for privacy.", "مخفي جزئياً للخصوصية.") + "</div>") + "</td></tr>" : "") +
          "<tr><th>" + T("Supplier", "المورد") + "</th><td>" + T("Not shown to buyers", "لا يظهر للمشتري") + "</td></tr>" +
          "<tr><th>" + T("Availability", "التوفر") + "</th><td>" + (it.in_stock ? T("In stock per supplier's last update", "متوفر حسب آخر تحديث من المورد") : T("Out of stock", "غير متوفر")) + "</td></tr>" +
          "</tbody></table>" +
          '<div class="notice" style="margin-bottom:16px"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg><div><p>' + T("Check fitment by part number before ordering. Fitment lookup by chassis number is coming later (not live).", "تأكد من التوافق برقم القطعة قبل الطلب. التحقق من التوافق برقم الشاصي قريباً (غير مفعّل).") + "</p></div></div>" +
          '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">' +
          (used ? '<span class="faint" style="font-size:13.5px">' + T("Quantity: 1 (single used item)", "الكمية: 1 (قطعة مستعملة واحدة)") + "</span>" : '<div class="qty"><button type="button" data-q="-1" aria-label="-">−</button><span>' + qty + '</span><button type="button" data-q="1" aria-label="+">+</button></div>') +
          '<button class="btn btn-primary" id="add-detail">' + T("Add to cart", "أضف للسلة") + "</button></div>" +
          '<p class="faint" style="margin-top:16px;font-size:13.5px">' + T("Same-day delivery and ordering by chassis number from a workshop: coming later, not live.", "التوصيل في نفس اليوم والطلب برقم الشاصي من الورشة: قريباً، غير مفعّل.") + "</p>" +
          "</div></div>" +
          '<div class="part-sticky-bar" id="part-sticky-bar"><div class="part-sticky-price ltr">' + P.money(it.retail_price_aed || it.price_aed) + ' <small>' + T("sample price", "سعر تجريبي") + '</small></div><button class="btn btn-primary" type="button" id="add-sticky">' + T("Add to cart", "أضف للسلة") + "</button></div>";
        root.querySelectorAll("[data-ph]").forEach(function (b) { b.addEventListener("click", function () { cur = +b.dataset.ph; draw(); }); });
        root.querySelectorAll("[data-q]").forEach(function (b) { b.addEventListener("click", function () { qty = Math.max(1, Math.min(20, qty + +b.dataset.q)); draw(); }); });
        $("#add-detail").addEventListener("click", function () { P.cart.add(it, used ? 1 : qty); P.toast(T("Added to cart", "أُضيفت إلى السلة")); });
        var sticky = $("#add-sticky");
        if (sticky) sticky.addEventListener("click", function () { P.cart.add(it, used ? 1 : qty); P.toast(T("Added to cart", "أُضيفت إلى السلة")); });
      }
      P.waPart = { en: it.name_en || it.name_ar, ar: it.name_ar || it.name_en };
      draw(); rerenderOnLang(draw);
      P.ready.then(function () { if (P.updateWhatsAppFab) P.updateWhatsAppFab(); });
    });
  };

  function lineHtml(l, editable) {
    var it = l.item;
    return '<div class="line-item"><img src="' + esc(P.photo(it, 0)) + '" alt=""><div><div class="badges" style="margin-bottom:6px">' + P.condBadges(it) + P.sampleBadge(it) + "</div>" +
      "<h3>" + esc(P.pick(it.name_en, it.name_ar)) + '</h3><div class="faint" style="font-size:13px">' + T("Part No.", "رقم القطعة") + ' <span class="mono ltr">' + esc(it.part_number) + "</span>" +
      (it.chassis_display ? " · " + T("Chassis", "الشاصي") + ' <span class="mono ltr">' + esc(P.maskChassis(it.chassis_prefix || it.chassis_display)) + "</span>" : "") + "</div></div>" +
      '<div class="li-end" style="text-align:end">' + '<div class="price" style="font-size:17px">' + P.money(it.price_aed * l.qty) + "</div>" +
      (editable ? (it.condition === "used" ? '<div class="faint" style="font-size:12.5px">× 1</div>' : '<div class="qty" style="margin-top:6px"><button type="button" data-dq="-1" data-id="' + esc(it.id) + '">−</button><span>' + l.qty + '</span><button type="button" data-dq="1" data-id="' + esc(it.id) + '">+</button></div>') +
        '<div><button class="btn btn-ghost btn-sm" style="margin-top:6px" data-rm="' + esc(it.id) + '">' + T("Remove", "إزالة") + "</button></div>" : '<div class="faint" style="font-size:12.5px">× ' + l.qty + "</div>") +
      "</div></div>";
  }
  function summaryHtml(lines) {
    var sub = lines.reduce(function (a, l) { return a + l.item.price_aed * l.qty; }, 0);
    return '<div class="sum-row"><span>' + T("Items subtotal", "مجموع القطع") + '</span><span class="ltr">' + P.money(sub) + "</span></div>" +
      '<div class="sum-row"><span>' + T("Shipping", "الشحن") + "</span><span>" + T("Shown when live", "يظهر عند التفعيل") + "</span></div>" +
      '<div class="sum-row"><span>' + T("Partklo fee", "رسوم Partklo") + "</span><span>" + T("Shown when live", "تظهر عند التفعيل") + "</span></div>" +
      '<div class="sum-row total"><span>' + T("Total (sample)", "الإجمالي (تجريبي)") + '</span><span class="ltr">' + P.money(sub) + "</span></div>" +
      '<p class="faint" style="font-size:12.5px;margin:8px 0 0">' + T("Sample prices. No payment is taken.", "أسعار تجريبية. لا يتم أخذ أي مبلغ.") + "</p>";
  }

  pages.cart = function () {
    function draw() {
      P.cart.lines().then(function (lines) {
        $("#cart-lines").innerHTML = lines.length ? lines.map(function (l) { return lineHtml(l, true); }).join("") : '<div class="empty">' + T("Your cart is empty.", "السلة فاضية.") + ' <a href="' + P.url("catalog.html") + '">' + T("Browse the catalog", "تصفح الكتالوج") + "</a></div>";
        $("#cart-sum").innerHTML = summaryHtml(lines);
        $("#to-checkout").setAttribute("aria-disabled", String(!lines.length));
      });
    }
    document.addEventListener("click", function (e) {
      var r = e.target.closest("[data-rm]"); if (r) { P.cart.remove(r.dataset.rm); draw(); return; }
      var q = e.target.closest("[data-dq]"); if (q) { var row = P.cart.get().filter(function (x) { return x.id === q.dataset.id; })[0]; if (row) { P.cart.setQty(row.id, Math.max(0, Math.min(20, row.qty + +q.dataset.dq))); draw(); } }
    });
    draw(); rerenderOnLang(draw);
  };

  pages.checkout = function () {
    var lines = [];
    function draw() {
      P.cart.lines().then(function (ls) {
        lines = ls;
        $("#co-lines").innerHTML = ls.length ? ls.map(function (l) { return lineHtml(l, false); }).join("") : '<div class="empty">' + T("Your cart is empty.", "السلة فاضية.") + "</div>";
        $("#co-sum").innerHTML = summaryHtml(ls);
      });
    }
    P.payments.status().then(function (s) {
      $("#pay-state").innerHTML = s.status === "ready" ? T("Payment gateway configured.", "بوابة الدفع مهيأة.") : T("Payments are not active yet. Processing is planned through Stripe UAE; details will follow after legal review.", "الدفع غير مفعّل حالياً، ومخطط له عبر Stripe الإمارات، والتفاصيل بعد المراجعة القانونية.");
      $("#place-order").disabled = s.status !== "ready";
    });
    $("#co-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(e.target), cust = {}; fd.forEach(function (v, k) { cust[k] = v; });
      P.payments.createCheckoutSession(lines, cust).then(function (r) {
        if (r.ok) return P.payments.redirectToCheckout(r);
        $("#pay-result").innerHTML = '<div class="notice notice-warn">' + T("Not submitted. Payments are not active yet. Processing is planned through Stripe UAE; details will follow after legal review.", "لم يُرسل الطلب. الدفع غير مفعّل حالياً، ومخطط له عبر Stripe الإمارات، والتفاصيل بعد المراجعة القانونية.") + "</div>";
      });
    });
    draw(); rerenderOnLang(draw);
  };

  P.ready.then(function () {
    var p = document.body.getAttribute("data-page");
    if (pages[p]) pages[p]();
  });
  P.pages = pages;
})();
