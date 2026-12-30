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
        if (vin) { var r = P.validateVin(vin, false); if (!r.ok) { msg.innerHTML = '<span class="err-text">' + T(r.en, r.ar) + "</span>"; return; } }
        var p = new URLSearchParams();
        if ($("#v-make").value) p.set("make", $("#v-make").value);
        if ($("#v-model").value) p.set("model", $("#v-model").value);
        if ($("#v-year").value) p.set("year", $("#v-year").value);
        /* The chassis number goes in the URL fragment (#), which browsers do not send to the server. */
        location.href = P.url("catalog.html" + (p.toString() ? "?" + p.toString() : "") + (vin ? "#vin=" + encodeURIComponent(vin) : ""));
      });
    });
  };

  pages.catalog = function () {
    var qs = new URLSearchParams(location.search);
    var hs = new URLSearchParams((location.hash || "").replace(/^#/, ""));
    var st = { q: qs.get("q") || "", category: qs.get("category") || "", make: qs.get("make") || "", model: qs.get("model") || "", year: qs.get("year") || "",
      condition: qs.get("condition") || "", grade: "", vin: hs.get("vin") || qs.get("vin") || "", vinHash: "" };
    var vinInfo = { state: "", make: "", years: [], listed: false };
    $("#f-q").value = st.q; $("#f-vin").value = st.vin; $("#f-cond").value = st.condition;
    P.catalog().then(function (items) {
      var opts = P.vehicleOptions(items);
      P.fillSelect($("#f-make"), opts.makes);
      P.fillSelect($("#f-year"), opts.years);
      if (st.make && opts.makes.indexOf(st.make) < 0) st.make = "";
      $("#f-make").value = st.make;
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
      function listedMatch(i, v) {
        if (st.vinHash && i.chassis_hash === st.vinHash) return true;
        if (!i.chassis_prefix) return false;
        var p = i.chassis_prefix;
        return v.indexOf(p) === 0 || p.indexOf(v) === 0;
      }
      function match(i) {
        var q = st.q.replace(/\s+/g, "").toUpperCase();
        if (q && i.part_number.replace(/\s+/g, "").toUpperCase().indexOf(q) < 0 &&
            (i.name_en + " " + i.name_ar).toUpperCase().indexOf(st.q.trim().toUpperCase()) < 0) return false;
        if (st.category && i.category !== st.category) return false;
        if (st.make && i.make !== st.make) return false;
        if (st.model && i.model !== st.model) return false;
        if (st.year && !yearOk(i, +st.year)) return false;
        if (st.condition && i.condition !== st.condition) return false;
        if (st.grade && i.grade !== st.grade) return false;
        if (st.vin) {
          var v = P.normVin(st.vin);
          if (vinInfo.listed || v.length !== 17) {
            if (!listedMatch(i, v)) return false;
          } else if (vinInfo.state === "decoded") {
            if (!P.makeMatches(vinInfo.make, i.make)) return false;
            if (!vinInfo.years.some(function (y) { return yearOk(i, y); })) return false;
          }
        }
        return true;
      }
      function vinNote() {
        var box = $("#vin-decode"); if (!box) return;
        var wa = '<a class="ltr" target="_blank" rel="noopener noreferrer" href="' + esc((P.cfg && P.cfg.contact && P.cfg.contact.whatsapp_link) || P.waBase) + '">WhatsApp</a>';
        if (vinInfo.state === "decoded") {
          var ys = vinInfo.years.join(" / ");
          box.innerHTML = '<div class="notice vin-read"><div><p>' + T("Read from the chassis number: " + esc(vinInfo.make) + ", model year " + ys + ".", "المقروء من رقم الشاصي: " + esc(vinInfo.make) + "، سنة الصنع " + ys + ".") +
            (vinInfo.years.length > 1 ? " " + T("The model-year character repeats every 30 years, so both years are shown.", "رمز سنة الصنع يتكرر كل 30 سنة، لذلك تظهر السنتان.") : "") +
            "</p></div></div>";
        } else if (vinInfo.state === "unknown") {
          box.innerHTML = '<div class="notice notice-warn"><div><p>' + T("We couldn't identify this chassis number; contact us on WhatsApp", "لم نتمكن من التعرّف على رقم الشاصي هذا؛ تواصل معنا عبر الواتساب") + " (" + wa + ").</p></div></div>";
        } else box.innerHTML = "";
      }
      function draw() {
        chips();
        var res = items.filter(match);
        $("#count").innerHTML = T(res.length + " listing(s) — sample data", res.length + " قطعة — بيانات تجريبية");
        $("#results").innerHTML = res.length ? res.map(P.card).join("") : '<div class="empty">' + T("No listings match these filters.", "لا توجد قطع تطابق هذه الفلاتر.") + "</div>";
        $("#page-title").innerHTML = st.condition === "used" ? T("Used parts", "قطع مستعملة") : T("Catalog", "الكتالوج");
        vinNote();
      }
      function clearDecoded() {
        if (vinInfo.state === "decoded") {
          if (st.make === vinInfo.make) { st.make = ""; $("#f-make").value = ""; st.model = ""; fillModels(); }
          if (vinInfo.years.map(String).indexOf(String(st.year)) >= 0) { st.year = ""; $("#f-year").value = ""; }
        }
        vinInfo = { state: "", make: "", years: [], listed: false };
      }
      function applyDecoded() {
        var v = P.normVin(st.vin);
        var mk = P.wmiMake(v), ys = P.vinYears(v);
        if (!mk || !ys.length) { vinInfo = { state: "unknown", make: "", years: [], listed: false }; draw(); return; }
        vinInfo = { state: "decoded", make: mk, years: ys, listed: false };
        if (opts.makes.indexOf(mk) >= 0) { st.make = mk; $("#f-make").value = mk; st.model = ""; fillModels(); }
        if (ys.length === 1) {
          if (opts.years.indexOf(ys[0]) < 0 && !$("#f-year").querySelector('option[value="' + ys[0] + '"]')) $("#f-year").insertAdjacentHTML("beforeend", '<option value="' + ys[0] + '">' + ys[0] + "</option>");
          st.year = String(ys[0]); $("#f-year").value = st.year;
        }
        draw();
      }
      function vinCheck() {
        var v = P.normVin($("#f-vin").value), msg = $("#vin-msg");
        clearDecoded();
        st.vin = v; st.vinHash = "";
        if (!v) { msg.innerHTML = ""; draw(); return; }
        if (v.length === 17) {
          var r = P.validateVin(v, false);
          if (!r.ok) { msg.innerHTML = '<span class="err-text">' + T(r.en, r.ar) + "</span>"; st.vin = ""; draw(); return; }
          msg.innerHTML = "";
          P.sha256(v).then(function (h) {
            st.vinHash = h;
            vinInfo.listed = items.some(function (i) { return listedMatch(i, v); });
            if (vinInfo.listed) { vinInfo.state = "listed"; draw(); } else applyDecoded();
          });
          return;
        }
        if (v.length > 17) msg.innerHTML = '<span class="err-text">' + T("Chassis number (VIN) must be exactly 17 characters", "رقم الشاصي يجب أن يكون 17 خانة بالضبط") + "</span>";
        else if (/[^A-Z0-9-]/.test(v)) msg.innerHTML = '<span class="err-text">' + T("Use letters and digits only", "استخدم حروفاً وأرقاماً فقط") + "</span>";
        else msg.innerHTML = '<span class="faint">' + T("Partial chassis numbers match the visible part of listed chassis numbers.", "الرقم الجزئي يطابق الجزء الظاهر من أرقام الشاصي المعروضة.") + "</span>";
        draw();
      }
      $("#filters").addEventListener("input", function (e) {
        var t = e.target;
        if (t.id === "f-q") st.q = t.value;
        if (t.id === "f-make") { st.make = t.value; st.model = ""; fillModels(); }
        if (t.id === "f-model") st.model = t.value;
        if (t.id === "f-year") st.year = t.value;
        if (t.id === "f-cond") st.condition = t.value;
        if (t.id === "f-grade") st.grade = t.value;
        if (t.id === "f-vin") return vinCheck();
        draw();
      });
      $("#filters").addEventListener("change", function (e) {
        var t = e.target;
        if (t.tagName === "SELECT") {
          if (t.id === "f-make") { st.make = t.value; st.model = ""; fillModels(); }
          if (t.id === "f-model") st.model = t.value;
          if (t.id === "f-year") st.year = t.value;
          if (t.id === "f-cond") st.condition = t.value;
          if (t.id === "f-grade") st.grade = t.value;
          draw();
        }
      });
      $("#filters").addEventListener("submit", function (e) { e.preventDefault(); });
      $("#reset").addEventListener("click", function () { st = { q: "", category: "", make: "", model: "", year: "", condition: "", grade: "", vin: "", vinHash: "" }; vinInfo = { state: "", make: "", years: [], listed: false }; HTMLFormElement.prototype.reset.call($("#filters")); fillModels(); P.fillSelect($("#f-year"), P.vehicleOptions(items).years); $("#vin-msg").innerHTML = ""; draw(); });
      $("#chips").addEventListener("click", function (e) { var c = e.target.closest("[data-cat]"); if (!c) return; st.category = c.dataset.cat; draw(); });
      rerenderOnLang(draw);
      if (st.vin) vinCheck(); else draw();
    });
  };

  pages.part = function () {
    var id = new URLSearchParams(location.search).get("id");
    P.catalog().then(function (items) {
      var it = items.filter(function (i) { return i.id === id; })[0] || items[0];
      var root = $("#part");
      if (!it) { root.innerHTML = '<div class="empty">' + T("Listing not found.", "القطعة غير موجودة.") + "</div>"; return; }
      var cur = 0, qty = 1;
      function draw() {
        var used = it.condition === "used";
        var photos = (it.photo_urls || []).map(P.url); while (photos.length < 2) photos.push("");
        var slots = photos.slice(0, Math.max(4, photos.length)); while (slots.length < 4) slots.push("");
        document.title = P.pick(it.name_en, it.name_ar) + " — Partklo (dev)";
        root.innerHTML =
          '<nav class="crumbs" aria-label="Breadcrumb"><a href="' + P.url("catalog.html") + '">' + T("Catalog", "الكتالوج") + "</a> / " + P.catName(it.category) + "</nav>" +
          '<div class="detail"><div><div class="gallery-main">' + (photos[cur] ? '<img src="' + esc(photos[cur]) + '" alt="' + esc(P.pick(it.name_en, it.name_ar)) + '">' : '<div class="slot-empty">' + T("Photo slot", "مكان صورة") + "</div>") + "</div>" +
          '<div class="thumbs">' + slots.map(function (p, i) { return '<button type="button" data-ph="' + i + '" aria-current="' + (i === cur) + '" aria-label="Photo ' + (i + 1) + '"' + (p ? "" : " disabled") + ">" + (p ? '<img src="' + esc(p) + '" alt="">' : '<span class="slot-empty">' + T("Photo slot " + (i + 1), "صورة " + (i + 1)) + "</span>") + "</button>"; }).join("") + "</div>" +
          (used ? '<p class="faint" style="margin-top:12px;font-size:13px">' + T("Used parts must have at least 2 photos of the actual part.", "القطع المستعملة لازم يكون لها صورتان على الأقل للقطعة نفسها.") + (it.is_sample ? " " + T("These are SAMPLE placeholder images.", "هذه صور توضيحية تجريبية.") : "") + "</p>" : "") +
          "</div><div>" +
          '<div class="badges" style="margin-bottom:12px">' + P.condBadges(it, true) + P.sampleBadge(it) + "</div>" +
          "<h1 style=\"font-size:clamp(26px,3.4vw,38px)\">" + esc(P.pick(it.name_en, it.name_ar)) + "</h1>" +
          '<div class="price" style="font-size:30px">' + P.money(it.price_aed) + (it.is_sample ? ' <small>' + T("sample price — example only", "سعر تجريبي — للتوضيح فقط") + "</small>" : "") + "</div>" +
          (used ? '<div class="cond-box"><h3>' + T("Condition — Used / مستعمل, grade " + esc(it.grade), "الحالة — Used / مستعمل، الدرجة " + esc(it.grade)) + "</h3><p style=\"margin:0 0 6px\">" + esc(it.notes || "") + '</p><p class="faint" style="margin:0;font-size:13px">' + T("Grade as stated by the supplier: A (excellent), B (fair), C (poor, for repair or parts).", "الدرجة حسب المورد: A (ممتازة)، B (متوسطة)، C (ضعيفة، تصلح للتصليح أو كقطع).") + "</p></div>" : "") +
          '<table class="spec"><tbody>' +
          "<tr><th>" + T("Part No.", "رقم القطعة") + '</th><td class="mono ltr">' + esc(it.part_number) + "</td></tr>" +
          "<tr><th>" + T("Make / model", "الماركة / الموديل") + "</th><td>" + esc([it.make, it.model].filter(Boolean).join(" ")) + "</td></tr>" +
          (P.years(it) ? "<tr><th>" + T("Years", "السنوات") + '</th><td class="ltr">' + P.years(it) + "</td></tr>" : "") +
          "<tr><th>" + T("Category", "الفئة") + "</th><td>" + P.catName(it.category) + "</td></tr>" +
          "<tr><th>" + T("Condition", "الحالة") + "</th><td>" + (used ? "Used / مستعمل" : "New / جديد") + "</td></tr>" +
          (it.chassis_display ? "<tr><th>" + T("Chassis No. (VIN)", "رقم الشاصي") + '</th><td><span class="mono ltr">' + esc(it.chassis_display) + "</span>" + (P.cfg.show_full_vin ? "" : '<div class="faint" style="font-size:12.5px">' + T("Partly hidden for privacy.", "مخفي جزئياً للخصوصية.") + "</div>") + "</td></tr>" : "") +
          "<tr><th>" + T("Supplier", "المورد") + "</th><td>" + (it.supplier_name ? esc(it.supplier_name) : T("Not shown to buyers", "لا يظهر للمشتري")) + "</td></tr>" +
          "<tr><th>" + T("Availability", "التوفر") + "</th><td>" + (it.in_stock ? T("In stock per supplier's last update", "متوفر حسب آخر تحديث من المورد") : T("Out of stock", "غير متوفر")) + "</td></tr>" +
          "</tbody></table>" +
          '<div class="notice" style="margin-bottom:16px"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg><div><p>' + T("Check fitment by part number before ordering. Fitment lookup by chassis number is coming later (not live).", "تأكد من التوافق برقم القطعة قبل الطلب. التحقق من التوافق برقم الشاصي قريباً (غير مفعّل).") + "</p></div></div>" +
          '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">' +
          (used ? '<span class="faint" style="font-size:13.5px">' + T("Quantity: 1 (single used item)", "الكمية: 1 (قطعة مستعملة واحدة)") + "</span>" : '<div class="qty"><button type="button" data-q="-1" aria-label="-">−</button><span>' + qty + '</span><button type="button" data-q="1" aria-label="+">+</button></div>') +
          '<button class="btn btn-primary" id="add-detail">' + T("Add to cart", "أضف للسلة") + "</button></div>" +
          '<p class="faint" style="margin-top:16px;font-size:13.5px">' + T("Same-day delivery and ordering by chassis number from a workshop: coming later, not live.", "التوصيل في نفس اليوم والطلب برقم الشاصي من الورشة: قريباً، غير مفعّل.") + "</p>" +
          "</div></div>";
        root.querySelectorAll("[data-ph]").forEach(function (b) { b.addEventListener("click", function () { cur = +b.dataset.ph; draw(); }); });
        root.querySelectorAll("[data-q]").forEach(function (b) { b.addEventListener("click", function () { qty = Math.max(1, Math.min(20, qty + +b.dataset.q)); draw(); }); });
        $("#add-detail").addEventListener("click", function () { P.cart.add(it, used ? 1 : qty); P.toast(T("Added to cart", "أُضيفت إلى السلة")); });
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
      (it.chassis_display ? " · " + T("Chassis", "الشاصي") + ' <span class="mono ltr">' + esc(it.chassis_display) + "</span>" : "") + "</div></div>" +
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
      $("#pay-state").innerHTML = s.status === "ready" ? T("Payment gateway configured.", "بوابة الدفع مهيأة.") : T("Payment status: pre-launch — disabled.", "حالة الدفع: قبل الإطلاق — غير مفعّل.");
      $("#place-order").disabled = s.status !== "ready";
    });
    $("#co-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(e.target), cust = {}; fd.forEach(function (v, k) { cust[k] = v; });
      P.payments.createCheckoutSession(lines, cust).then(function (r) {
        if (r.ok) return P.payments.redirectToCheckout(r);
        $("#pay-result").innerHTML = '<div class="notice notice-warn">' + T("Not submitted: payments are not live yet (pre-launch). No payment was taken.", "لم يُرسل الطلب: الدفع غير مفعّل بعد (قبل الإطلاق). لم يتم أخذ أي مبلغ.") + "</div>";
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
