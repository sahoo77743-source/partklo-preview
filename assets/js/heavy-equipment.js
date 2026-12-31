/* Heavy equipment parts section (decisions_log item 16). DEVELOPMENT ONLY.
   - Separate sample data: data/heavy_equipment.public.json (car catalog data/catalog.public.json is not touched).
   - Search by part number / part name / machine serial or PIN. NO car VIN decoding is applied.
   - Strict A/B/C guard reused from app.js (P.strictType): inconsistent listings are withheld, never converted.
   - Also drives the home-page tabs «السيارات | المعدات الثقيلة» when #search-tabs exists on index.html. */
(function () {
  "use strict";
  var P = window.Partklo, T = P.T, esc = P.esc;
  function $(s, r) { return (r || document).querySelector(s); }

  P.HE_CATS = [
    ["excavators", "Excavators", "حفارات"], ["loaders", "Wheel loaders", "شيولات (لوادر)"],
    ["bulldozers", "Bulldozers", "بلدوزرات"], ["cranes", "Cranes", "رافعات"],
    ["heavy_trucks", "Heavy trucks & trailers", "شاحنات ومقطورات ثقيلة"], ["generators", "Generators", "مولدات"]
  ];
  P.heCatName = function (k) { var c = P.HE_CATS.filter(function (x) { return x[0] === k; })[0]; return c ? T(c[1], c[2]) : esc(k || ""); };
  var heP;
  P.heavyCatalog = function () {
    return heP || (heP = fetch(P.url("data/heavy_equipment.public.json"), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : { items: [] }; }).then(function (d) {
      var all = d.items || [], ok = all.filter(function (i) { return P.isConsistent(i) && (!P.channelsValid || P.channelsValid(i)); });
      P.heWithheldCount = all.length - ok.length;
      if (P.heWithheldCount) console.warn("Partklo: " + P.heWithheldCount + " heavy-equipment listing(s) withheld: part_type missing/invalid or conflicts with condition.");
      return ok;
    }).catch(function () { return []; }));
  };
  function normCode(s) { return String(s || "").replace(/\s+/g, "").toUpperCase(); }
  function uniq(a) { return Array.from(new Set(a.filter(Boolean))).sort(); }

  /* ---------- cards ---------- */
  function heCard(it) {
    var href = P.url("heavy-equipment.html?id=" + encodeURIComponent(it.id));
    var mach = [it.equipment_brand, it.equipment_model].filter(Boolean).join(" ");
    return '<article class="card' + (it.condition === "used" ? " is-used" : "") + '" data-id="' + esc(it.id) + '" data-part-type="' + esc(P.strictType(it)) + '">' +
      '<a class="card-media" href="' + href + '" tabindex="-1" aria-hidden="true"><img loading="lazy" src="' + esc(P.photo(it, 0)) + '" alt=""><div class="badges">' + P.sampleBadge(it) + "</div></a>" +
      '<div class="card-body"><div class="badges">' + P.condBadges(it) + "</div>" +
      '<h3 class="card-title"><a href="' + href + '">' + esc(P.pick(it.name_en, it.name_ar)) + "</a></h3>" +
      '<div class="meta"><span>' + T("Part No.", "رقم القطعة") + ': <b class="mono ltr">' + esc(it.part_number) + "</b></span>" +
      "<span>" + P.heCatName(it.equipment_category) + (mach ? " · " + esc(mach) : "") + "</span>" +
      ((it.brand || it.country_of_origin) ? "<span>" + (it.brand ? T("Brand: ", "العلامة: ") + "<b>" + esc(it.brand) + "</b>" : "") + (it.brand && it.country_of_origin ? " · " : "") +
        (it.country_of_origin ? T("Origin: ", "المنشأ: ") + esc(it.country_of_origin) : "") + "</span>" : "") +
      (String(it.serial_or_stamped_code || "").trim() ? "<span>" + T("Serial / stamped code: ", "الرقم التسلسلي / الكود المحفور: ") + '<b class="mono ltr">' + esc(it.serial_or_stamped_code) + "</b></span>" : "") +
      "</div>" +
      (it.condition === "used" && it.machine_serial_display ? '<div class="vin-row">' + T("Donor machine serial / PIN", "الرقم التسلسلي / PIN للمعدة المصدر") + ': <span class="mono ltr">' + esc(it.machine_serial_display) + "</span></div>" : "") +
      '<div class="card-foot"><div class="price">' + P.money(it.price_aed) + (it.is_sample ? " <small>" + T("sample price", "سعر تجريبي") + "</small>" : "") + "</div>" +
      '<a class="btn btn-ghost btn-sm" href="' + href + '">' + T("View details", "عرض التفاصيل") + "</a></div></div></article>";
  }

  /* ---------- detail ---------- */
  function heDetail(it, cur) {
    var used = it.condition === "used";
    var photos = (it.photo_urls || []).map(P.url);
    if (cur >= photos.length) cur = 0;
    var uc = P.usedCondLabel(it);
    return '<nav class="crumbs" aria-label="Breadcrumb"><a href="' + P.url("heavy-equipment.html") + '">' + T("Heavy equipment", "قطع المعدات الثقيلة") + "</a> / " + P.heCatName(it.equipment_category) + "</nav>" +
      '<div class="detail" id="he-detail-card" data-id="' + esc(it.id) + '"><div><div class="gallery-main">' + (photos[cur] ? '<img src="' + esc(photos[cur]) + '" alt="' + esc(P.pick(it.name_en, it.name_ar)) + '">' : '<div class="slot-empty">' + T("Photo slot", "مكان صورة") + "</div>") + "</div>" +
      (photos.length > 1 ? '<div class="thumbs">' + photos.map(function (p, i) { return '<button type="button" data-he-ph="' + i + '" aria-current="' + (i === cur) + '" aria-label="Photo ' + (i + 1) + '"><img src="' + esc(p) + '" alt=""></button>'; }).join("") + "</div>" : "") +
      P.codesBlock(it, "codes-under-photo") +
      (used ? '<p class="faint" style="margin-top:12px;font-size:13px">' + T("Used parts must have at least 2 photos of the actual part.", "القطع المستعملة لازم يكون لها صورتان على الأقل للقطعة نفسها.") + (it.is_sample ? " " + T("These are SAMPLE placeholder images.", "هذه صور توضيحية تجريبية.") : "") + "</p>" : "") +
      "</div><div>" +
      '<div class="badges" style="margin-bottom:12px">' + P.condBadges(it, true) + P.sampleBadge(it) + "</div>" +
      '<h2 style="font-size:clamp(24px,3.2vw,34px)">' + esc(P.pick(it.name_en, it.name_ar)) + "</h2>" +
      '<div class="price" style="font-size:30px">' + P.money(it.price_aed) + (it.is_sample ? " <small>" + T("sample price — example only", "سعر تجريبي — للتوضيح فقط") + "</small>" : "") + "</div>" +
      (used ? '<div class="cond-box"><h3>' + T("Condition — Used / مستعمل", "الحالة — Used / مستعمل") + (uc ? " · " + uc : "") + '</h3><p style="margin:0">' + esc(it.notes || "") + "</p></div>" : "") +
      '<table class="spec"><tbody>' +
      "<tr><th>" + T("Part No.", "رقم القطعة") + '</th><td class="mono ltr">' + esc(it.part_number) + "</td></tr>" +
      "<tr><th>" + T("Serial / stamped code", "الرقم التسلسلي / الكود المحفور") + "</th><td>" + (String(it.serial_or_stamped_code || "").trim() ? '<span class="mono ltr">' + esc(it.serial_or_stamped_code) + "</span>" : '<span class="faint">' + T("Not stamped / not provided by supplier", "غير محفور / لم يوفّره المورد") + "</span>") + "</td></tr>" +
      "<tr><th>" + T("Equipment category", "فئة المعدة") + "</th><td>" + P.heCatName(it.equipment_category) + "</td></tr>" +
      "<tr><th>" + T("Equipment brand / model", "ماركة / موديل المعدة") + "</th><td>" + esc([it.equipment_brand, it.equipment_model].filter(Boolean).join(" ")) + "</td></tr>" +
      "<tr><th>" + T("Part type", "نوع القطعة") + "</th><td>" + P.partTypeLabel(it) + "</td></tr>" +
      (it.brand ? "<tr><th>" + T("Brand", "العلامة التجارية") + "</th><td>" + esc(it.brand) + "</td></tr>" : "") +
      (it.country_of_origin ? "<tr><th>" + T("Country of origin", "بلد المنشأ") + "</th><td>" + esc(it.country_of_origin) + "</td></tr>" : "") +
      "<tr><th>" + T("Condition", "الحالة") + "</th><td>" + (used ? "Used / مستعمل" + (uc ? " — " + uc : "") : "New / جديد") + "</td></tr>" +
      (used && it.machine_serial_display ? "<tr><th>" + T("Donor machine serial / PIN", "الرقم التسلسلي / PIN للمعدة المصدر") + '</th><td><span class="mono ltr">' + esc(it.machine_serial_display) + '</span><div class="faint" style="font-size:12.5px">' + T("Partly hidden for privacy.", "مخفي جزئياً للخصوصية.") + "</div></td></tr>" : "") +
      "<tr><th>" + T("Supplier", "المورد") + "</th><td>" + P.supplierPublicLabel(it) + "</td></tr>" +
      "<tr><th>" + T("Availability", "التوفر") + "</th><td>" + (it.in_stock ? T("In stock per supplier's last update", "متوفر حسب آخر تحديث من المورد") : T("Out of stock", "غير متوفر")) + "</td></tr>" +
      "</tbody></table>" +
      P.listingInquiry(it, "heavy-equipment.html") +
      '<div class="notice" style="margin-bottom:16px"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg><div><p>' +
      T("Check compatibility by part number and machine serial / PIN before ordering. Ordering and payments are not live (pre-launch). The pre-payment confirmation step for heavy equipment is not built yet.", "تأكد من التوافق برقم القطعة والرقم التسلسلي / PIN للمعدة قبل الطلب. الطلب والدفع غير مفعّلين (قبل الإطلاق). خطوة التأكيد قبل الدفع للمعدات الثقيلة لم تُبنَ بعد.") + "</p></div></div>" +
      '<p class="faint" style="font-size:13.5px">' + T("Counterfeit or fake-branded parts (carrying a fake OEM or unauthorized logo) are strictly prohibited across all categories, including heavy equipment.", "يُمنع منعاً باتاً بيع أي قطع مقلّدة أو تحمل شعار وكالة أو علامة تجارية مزيفة في جميع الفئات، بما فيها المعدات الثقيلة.") + "</p>" +
      '<a class="btn btn-ghost btn-sm" href="' + P.url("heavy-equipment.html") + '">' + T("← Back to heavy equipment listings", "→ رجوع لقائمة قطع المعدات الثقيلة") + "</a>" +
      "</div></div>";
  }

  /* ---------- heavy page ---------- */
  function heavyPage() {
    var qs = new URLSearchParams(location.search);
    var hs = new URLSearchParams((location.hash || "").replace(/^#/, ""));
    var st = { q: qs.get("q") || "", serial: hs.get("serial") || qs.get("serial") || "", category: qs.get("category") || "", brand: qs.get("brand") || "",
      model: qs.get("model") || "", partType: qs.get("part_type") || "", condition: qs.get("condition") || "", grade: qs.get("grade") || "" };
    var detailId = qs.get("id") || "", photoCur = 0;
    if (P.HE_CATS.every(function (c) { return c[0] !== st.category; })) st.category = "";
    if (["A", "B", "C"].indexOf(st.partType) < 0) st.partType = "";
    if (["new", "used"].indexOf(st.condition) < 0) st.condition = "";
    if (["A", "B", "C"].indexOf(st.grade) < 0) st.grade = "";

    P.heavyCatalog().then(function (allItems) {
      var items = allItems;
      /* Item 18: only listings eligible for the selected trade channel. */
      function applyChannel() { items = P.channel ? allItems.filter(function (i) { return P.inChannel(i, P.channel); }) : []; }
      function drawSwitcher() { P.renderChannelSwitcher($("#channel-switcher"), { counts: P.channelCounts(allItems) }); }
      applyChannel(); drawSwitcher();
      var catSel = $("#he-cat");
      catSel.innerHTML = '<option value="">—</option>' + P.HE_CATS.map(function (c) { return '<option value="' + c[0] + '">' + esc(c[1] + " / " + c[2]) + "</option>"; }).join("");
      catSel.value = st.category;
      function brands() { return uniq(items.filter(function (i) { return !st.category || i.equipment_category === st.category; }).map(function (i) { return i.equipment_brand; })); }
      function models() { return uniq(items.filter(function (i) { return (!st.category || i.equipment_category === st.category) && (!st.brand || i.equipment_brand === st.brand); }).map(function (i) { return i.equipment_model; })); }
      function fillBrandModel() {
        P.fillSelect($("#he-brand"), brands());
        if (st.brand && brands().indexOf(st.brand) < 0) st.brand = "";
        $("#he-brand").value = st.brand;
        P.fillSelect($("#he-model"), models());
        if (st.model && models().indexOf(st.model) < 0) st.model = "";
        $("#he-model").value = st.model;
      }
      fillBrandModel();
      $("#he-q").value = st.q; $("#he-serial").value = st.serial;
      $("#he-part-type").value = st.partType; $("#he-cond").value = st.condition; $("#he-grade").value = st.grade;

      function serialOk() {
        var s = normCode(st.serial), msg = $("#he-serial-msg");
        if (!s) { msg.innerHTML = ""; return true; }
        if (!/^[A-Z0-9-]{3,30}$/.test(s)) { msg.innerHTML = '<span class="err-text">' + T("Machine serial / PIN: use 3–30 letters, digits or hyphens", "الرقم التسلسلي / PIN للمعدة: استخدم من 3 إلى 30 حرفاً أو رقماً أو شرطة") + "</span>"; return false; }
        msg.innerHTML = '<span class="faint">' + T("Matched as text against listed machine serials / PINs (no car VIN decoding).", "مطابقة نصية مع الأرقام التسلسلية / PIN للمعدات المعروضة (بدون فك رقم شاصي السيارة).") + "</span>";
        return true;
      }
      function serialMatch(i, s) {
        var p = normCode(i.machine_serial_prefix);
        return !!p && (s.indexOf(p) === 0 || p.indexOf(s) === 0);
      }
      function match(i) {
        var q = normCode(st.q);
        if (q && normCode(i.part_number).indexOf(q) < 0 && (i.name_en + " " + i.name_ar).toUpperCase().indexOf(st.q.trim().toUpperCase()) < 0) return false;
        if (st.category && i.equipment_category !== st.category) return false;
        if (st.brand && i.equipment_brand !== st.brand) return false;
        if (st.model && i.equipment_model !== st.model) return false;
        if (st.partType && P.strictType(i) !== st.partType) return false;
        if (st.condition && i.condition !== st.condition) return false;
        if (st.grade && i.grade !== st.grade) return false;
        var s = normCode(st.serial);
        if (s && !serialMatch(i, s)) return false;
        return true;
      }
      function chips() {
        var saved = st.category, counts = {};
        st.category = "";
        items.filter(match).forEach(function (i) { counts[i.equipment_category] = (counts[i.equipment_category] || 0) + 1; });
        st.category = saved;
        $("#he-chips").innerHTML = '<button type="button" class="chip" data-he-cat="" aria-pressed="' + (!st.category) + '">' + T("All", "الكل") + "</button>" +
          P.HE_CATS.map(function (c) { return '<button type="button" class="chip" data-he-cat="' + c[0] + '" aria-pressed="' + (st.category === c[0]) + '">' + T(c[1], c[2]) + " <span class=\"faint\">(" + (counts[c[0]] || 0) + ")</span></button>"; }).join("");
      }
      function drawDetail() {
        var wrap = $("#he-detail-wrap"), root = $("#he-detail");
        if (!detailId) { wrap.hidden = true; root.innerHTML = ""; return; }
        var it = allItems.filter(function (i) { return i.id === detailId; })[0];
        wrap.hidden = false;
        if (it && !P.inChannel(it, P.channel)) {
          root.innerHTML = P.channelBlockHtml(it, P.channel, "heavy-equipment.html");
          return;
        }
        root.innerHTML = it ? heDetail(it, photoCur) : '<div class="empty">' + T("Listing not found.", "القطعة غير موجودة.") + "</div>";
        root.querySelectorAll("[data-he-ph]").forEach(function (b) { b.addEventListener("click", function () { photoCur = +b.dataset.hePh; drawDetail(); }); });
      }
      function draw() {
        var okSerial = serialOk();
        chips();
        var res = okSerial ? items.filter(match) : [];
        $("#he-count").innerHTML = P.channelBadge() + " " + T(res.length + " listing(s) — sample data — pre-launch", res.length + " قطعة — بيانات تجريبية للتوضيح فقط — قبل الإطلاق");
        $("#he-results").innerHTML = res.length ? res.map(heCard).join("") : '<div class="empty">' + T("No listings match these filters.", "لا توجد قطع تطابق هذه الفلاتر.") + "</div>";
        drawDetail();
      }
      $("#he-filters").addEventListener("input", function (e) {
        var t = e.target;
        if (t.id === "he-q") st.q = t.value;
        else if (t.id === "he-serial") st.serial = t.value;
        else return;
        draw();
      });
      $("#he-filters").addEventListener("change", function (e) {
        var t = e.target; if (t.tagName !== "SELECT") return;
        if (t.id === "he-cat") { st.category = t.value; st.brand = ""; st.model = ""; fillBrandModel(); }
        if (t.id === "he-brand") { st.brand = t.value; st.model = ""; fillBrandModel(); }
        if (t.id === "he-model") st.model = t.value;
        if (t.id === "he-part-type") st.partType = t.value;
        if (t.id === "he-cond") st.condition = t.value;
        if (t.id === "he-grade") st.grade = t.value;
        draw();
      });
      $("#he-filters").addEventListener("submit", function (e) { e.preventDefault(); });
      $("#he-chips").addEventListener("click", function (e) {
        var c = e.target.closest("[data-he-cat]"); if (!c) return;
        st.category = c.dataset.heCat; st.brand = ""; st.model = ""; $("#he-cat").value = st.category; fillBrandModel(); draw();
      });
      $("#he-reset").addEventListener("click", function () {
        st = { q: "", serial: "", category: "", brand: "", model: "", partType: "", condition: "", grade: "" };
        HTMLFormElement.prototype.reset.call($("#he-filters"));
        $("#he-q").value = ""; $("#he-serial").value = ""; $("#he-cat").value = ""; $("#he-part-type").value = ""; $("#he-cond").value = ""; $("#he-grade").value = "";
        fillBrandModel(); draw();
      });
      document.addEventListener("partklo:lang", draw);
      draw();
      if (detailId) { var w = $("#he-detail-wrap"); if (w && !w.hidden) w.scrollIntoView({ block: "start" }); }
    });
  }

  /* ---------- home tabs: Cars | Heavy equipment ---------- */
  function homeTabs() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll("#search-tabs [role=tab]"));
    if (!tabs.length) return;
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (t, idx) {
      t.addEventListener("click", function () { select(t, false); });
      t.addEventListener("keydown", function (e) {
        var rtl = document.documentElement.getAttribute("dir") === "rtl";
        var next = null;
        if (e.key === "ArrowRight") next = tabs[(idx + (rtl ? -1 : 1) + tabs.length) % tabs.length];
        else if (e.key === "ArrowLeft") next = tabs[(idx + (rtl ? 1 : -1) + tabs.length) % tabs.length];
        else if (e.key === "Home") next = tabs[0];
        else if (e.key === "End") next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); select(next, true); }
      });
    });
    var initial = tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0] || tabs[0];
    select(initial, false);

    var hf = $("#he-home-form");
    if (!hf) return;
    P.heavyCatalog().then(function (allHomeItems) {
      var items = allHomeItems;
      function applyHomeChannel() { items = P.channel ? allHomeItems.filter(function (i) { return P.inChannel(i, P.channel); }) : []; }
      applyHomeChannel();
      var catSel = $("#hh-cat");
      function drawCats() {
        var cur = catSel.value;
        catSel.innerHTML = '<option value="">—</option>' + P.HE_CATS.map(function (c) { return '<option value="' + c[0] + '">' + esc(P.lang() === "ar" ? c[2] + " / " + c[1] : c[1] + " / " + c[2]) + "</option>"; }).join("");
        catSel.value = cur;
      }
      function brands() { return uniq(items.filter(function (i) { return !catSel.value || i.equipment_category === catSel.value; }).map(function (i) { return i.equipment_brand; })); }
      function models() { var b = $("#hh-brand").value; return uniq(items.filter(function (i) { return (!catSel.value || i.equipment_category === catSel.value) && (!b || i.equipment_brand === b); }).map(function (i) { return i.equipment_model; })); }
      function fillBM() { P.fillSelect($("#hh-brand"), brands()); P.fillSelect($("#hh-model"), models()); }
      drawCats(); fillBM();
      document.addEventListener("partklo:channel", function () { applyHomeChannel(); fillBM(); });
      document.addEventListener("partklo:lang", drawCats);
      catSel.addEventListener("change", fillBM);
      $("#hh-brand").addEventListener("change", function () { P.fillSelect($("#hh-model"), models()); });
      hf.addEventListener("submit", function (e) {
        e.preventDefault();
        var msg = $("#hh-serial-msg"), s = normCode($("#hh-serial").value);
        msg.innerHTML = "";
        if (s && !/^[A-Z0-9-]{3,30}$/.test(s)) { msg.innerHTML = '<span class="err-text">' + T("Machine serial / PIN: use 3–30 letters, digits or hyphens", "الرقم التسلسلي / PIN للمعدة: استخدم من 3 إلى 30 حرفاً أو رقماً أو شرطة") + "</span>"; return; }
        var p = new URLSearchParams();
        if ($("#hh-q").value.trim()) p.set("q", $("#hh-q").value.trim());
        if (catSel.value) p.set("category", catSel.value);
        if ($("#hh-brand").value) p.set("brand", $("#hh-brand").value);
        if ($("#hh-model").value) p.set("model", $("#hh-model").value);
        /* Like the car chassis number, the machine serial / PIN goes in the URL fragment (#), which browsers do not send to the server. */
        location.href = P.withChannel(P.url("heavy-equipment.html" + (p.toString() ? "?" + p.toString() : "") + (s ? "#serial=" + encodeURIComponent(s) : "")));
      });
    });
  }

  P.ready.then(function () {
    var p = document.body.getAttribute("data-page");
    if (p === "heavy") heavyPage();
    if (p === "home") homeTabs();
  });
})();
