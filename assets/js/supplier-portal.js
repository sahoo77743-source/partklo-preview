/* Supplier Portal Pre-Launch Preview: lock banner, accessible tabs, local dry-run validator. DEVELOPMENT ONLY. */
(function () {
  "use strict";
  var P = window.Partklo;
  if (!P) return;
  var T = P.T, esc = P.esc;
  function $(s, r) { return (r || document).querySelector(s); }

  var SAMPLES = {
    valid: [
      {
        part_number: "SP-DEMO-1001",
        name_en: "Front Brake Pad Set",
        category: "brakes",
        part_type: "A",
        condition: "new",
        brand: "Toyota Genuine",
        country_of_origin: "Japan",
        serial_or_stamped_code: "STAMP-1001",
        price_aed: 260,
        photo_urls: ["https://example.invalid/pad-1.jpg"],
        supplier_zone_type: "uae_mainland",
        trade_channels: ["local_uae", "export"]
      }
    ],
    zoneErr: [
      {
        part_number: "SP-FZ-2002",
        name_en: "Air Filter",
        category: "filters",
        part_type: "B",
        condition: "new",
        brand: "Denso",
        country_of_origin: "Japan",
        serial_or_stamped_code: "STAMP-2002",
        price_aed: 95,
        photo_urls: ["https://example.invalid/af-1.jpg"],
        supplier_zone_type: "uae_free_zone_export_only",
        trade_channels: ["local_uae", "export"]
      }
    ],
    usedErr: [
      {
        part_number: "SP-TR-3003",
        name_en: "Used Tire Sample",
        category: "tires",
        part_type: "C",
        condition: "used",
        brand: "Michelin",
        country_of_origin: "France",
        price_aed: 180,
        photo_urls: ["https://example.invalid/only-one.jpg"],
        supplier_zone_type: "uae_mainland",
        trade_channels: ["local_uae"]
      }
    ]
  };

  function parseCsv(text) {
    var lines = text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    if (lines.length < 2) return [];
    var headers = lines[0].split(",").map(function (h) { return h.trim().replace(/^"|"$/g, ""); });
    return lines.slice(1).map(function (line) {
      var vals = line.split(",").map(function (v) { return v.trim().replace(/^"|"$/g, ""); });
      var obj = {};
      headers.forEach(function (h, i) { obj[h] = vals[i] || ""; });
      if (typeof obj.photo_urls === "string") obj.photo_urls = obj.photo_urls ? obj.photo_urls.split(/[;|]/).map(function (s) { return s.trim(); }).filter(Boolean) : [];
      if (typeof obj.trade_channels === "string") obj.trade_channels = obj.trade_channels ? obj.trade_channels.split(/[;|]/).map(function (s) { return s.trim(); }).filter(Boolean) : [];
      return obj;
    });
  }

  function validateRow(row, idx) {
    var issues = [];
    var pt = String(row.part_type || "").trim().toUpperCase();
    var cond = String(row.condition || "").trim().toLowerCase();
    var cat = String(row.category || "").trim().toLowerCase();
    var photos = Array.isArray(row.photo_urls) ? row.photo_urls.filter(Boolean) : [];
    var zone = String(row.supplier_zone_type || "").trim();
    var chs = Array.isArray(row.trade_channels) ? row.trade_channels.filter(Boolean) : [];

    if (!String(row.part_number || "").trim()) issues.push(T("Missing part_number.", "رقم القطعة part_number مفقود."));
    if (["A", "B", "C"].indexOf(pt) < 0) issues.push(T("part_type must be strictly A, B, or C.", "يجب أن يكون part_type أحد القيم A أو B أو C فقط."));
    if ((pt === "A" || pt === "B") && cond !== "new") issues.push(T("part_type A/B requires condition = 'new'.", "التصنيف A أو B يتطلب condition = 'new'."));
    if (pt === "C" && cond !== "used") issues.push(T("part_type C requires condition = 'used'.", "التصنيف C يتطلب condition = 'used'."));
    if (cat === "tires" && (pt === "C" || cond === "used")) issues.push(T("Used tires (C) are strictly prohibited — new tires (A/B) only.", "الإطارات المستعملة (C) محظورة تماماً — الإطارات الجديدة (A/B) فقط."));
    if (!String(row.brand || "").trim()) issues.push(T("Missing brand.", "العلامة التجارية brand مفقودة."));
    if (!String(row.country_of_origin || "").trim()) issues.push(T("Missing country_of_origin.", "بلد المنشأ country_of_origin مفقود."));
    if (!(Number(row.price_aed) > 0)) issues.push(T("price_aed must be greater than 0.", "يجب أن يكون السعر price_aed أكبر من 0."));
    if (cond === "used" && photos.length < 2) issues.push(T("Used parts (C) require at least 2 real photos.", "القطع المستعملة (C) تتطلب صورتين حقيقيتين على الأقل."));
    else if (photos.length < 1) issues.push(T("At least 1 photo is required.", "مطلوب صورة واحدة على الأقل."));
    if (cond === "used" && !String(row.chassis_number || row.chassis_display || row.chassis_prefix || "").trim()) {
      issues.push(T("Used parts (C) require donor vehicle chassis number.", "القطع المستعملة (C) تتطلب رقم شاصي المركبة المصدر."));
    }
    var allowedZones = {
      uae_mainland: ["local_uae", "export"],
      uae_free_zone_export_only: ["export"],
      international_import: ["import"]
    };
    if (!allowedZones[zone]) {
      issues.push(T("Invalid supplier_zone_type (expected uae_mainland, uae_free_zone_export_only, or international_import).", "قيمة supplier_zone_type غير صالحة."));
    } else if (!chs.length) {
      issues.push(T("trade_channels must list at least one eligible channel.", "يجب تحديد قناة واحدة مؤهلة على الأقل في trade_channels."));
    } else {
      chs.forEach(function (c) {
        if (allowedZones[zone].indexOf(c) < 0) {
          issues.push(T("Channel '" + esc(c) + "' is not allowed for zone '" + esc(zone) + "'.", "القناة '" + esc(c) + "' غير مسموحة للمنطقة '" + esc(zone) + "'."));
        }
      });
    }
    return { index: idx + 1, partNumber: row.part_number || ("Row #" + (idx + 1)), ok: issues.length === 0, issues: issues };
  }

  function initTabs() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll(".sp-tab"));
    if (!tabs.length) return;
    function activate(tab) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.setAttribute("tabindex", on ? "0" : "-1");
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !on;
      });
    }
    tabs.forEach(function (t, idx) {
      t.addEventListener("click", function () { activate(t); });
      t.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          var dir = e.key === "ArrowRight" ? 1 : -1;
          if (document.documentElement.dir === "rtl") dir = -dir;
          var next = tabs[(idx + dir + tabs.length) % tabs.length];
          activate(next); next.focus();
        }
      });
    });
  }

  function initChecker() {
    var ta = $("#sp-feed-input"), sumEl = $("#sp-check-summary"), resEl = $("#sp-check-results");
    if (!ta) return;
    function runCheck() {
      var raw = ta.value.trim();
      if (!raw) {
        sumEl.innerHTML = '<div class="notice notice-warn">' + T("Paste JSON or CSV rows first, or click one of the sample buttons above.", "الصق بيانات JSON أو CSV أولاً، أو اضغط أحد أزرار العينات بالأعلى.") + "</div>";
        resEl.innerHTML = "";
        return;
      }
      var rows = [];
      try {
        if (raw.charAt(0) === "[" || raw.charAt(0) === "{") {
          var parsed = JSON.parse(raw);
          rows = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.items) ? parsed.items : [parsed]);
        } else {
          rows = parseCsv(raw);
        }
      } catch (e) {
        sumEl.innerHTML = '<div class="notice notice-warn"><span class="err-text">' + T("Could not parse input: " + esc(e.message), "تعذّر قراءة البيانات: " + esc(e.message)) + "</span></div>";
        resEl.innerHTML = "";
        return;
      }
      if (!rows.length) {
        sumEl.innerHTML = '<div class="notice notice-warn">' + T("No rows found to validate.", "لم يتم العثور على صفوف للفحص.") + "</div>";
        resEl.innerHTML = "";
        return;
      }
      var results = rows.map(validateRow);
      var passed = results.filter(function (r) { return r.ok; }).length;
      var failed = results.length - passed;
      sumEl.innerHTML = '<div class="grid g3"><div class="stat"><span>' + T("Rows checked", "الصفوف المفحوصة") + "</span><b>" + results.length + '</b></div><div class="stat ok"><span>' + T("Passed", "مطابقة") + "</span><b>" + passed + '</b></div><div class="stat err"><span>' + T("Rejected", "مرفوضة") + "</span><b>" + failed + "</b></div></div>";
      resEl.innerHTML = results.map(function (r) {
        return '<div class="dryrun-row ' + (r.ok ? "pass" : "fail") + '"><div><strong>' + T("Row " + r.index, "صف " + r.index) + ': <span class="mono ltr">' + esc(r.partNumber) + "</span></strong> · " +
          (r.ok ? '<span class="ok-text">' + T("PASS — Ready for import", "مطابق — جاهز للاستيراد") + "</span>" : '<span class="err-text">' + T("FAIL — Rejected", "مرفوض — يحتاج تصحيح") + "</span>") + "</div>" +
          (r.issues.length ? '<ul class="dryrun-issues">' + r.issues.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>" : "") + "</div>";
      }).join("");
    }
    $("#sp-load-valid").addEventListener("click", function () { ta.value = JSON.stringify(SAMPLES.valid, null, 2); runCheck(); });
    $("#sp-load-zone-err").addEventListener("click", function () { ta.value = JSON.stringify(SAMPLES.zoneErr, null, 2); runCheck(); });
    $("#sp-load-used-err").addEventListener("click", function () { ta.value = JSON.stringify(SAMPLES.usedErr, null, 2); runCheck(); });
    $("#sp-run-check").addEventListener("click", runCheck);
    $("#sp-clear-check").addEventListener("click", function () { ta.value = ""; sumEl.innerHTML = ""; resEl.innerHTML = ""; });
  }

  P.ready.then(function (cfg) {
    initTabs();
    initChecker();
  });
})();
