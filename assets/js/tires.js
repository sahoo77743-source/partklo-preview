/* Tires section (decisions_log item 17, incl. Motorcycles and the 19 Dec 2026 12:30 PM update:
   Motorcycle Tires and Truck Tires subsections). DEVELOPMENT ONLY.
   - Separate sample data: data/tires.public.json (catalog.public.json and heavy_equipment.public.json are not touched).
   - NEW TIRES ONLY: strict guard accepts only part_type "A" or "B" with condition "new", plus a valid size, DOT week + year,
     brand, country_of_origin, one of 5 vehicle types, and >= 1 photo. Used (C) tires and incomplete listings are withheld.
   - Size formats: metric (265/65 R17, 295/80 R22.5), metric_zr (120/70 ZR17), inch_dash (3.00-18),
     flotation (11R22.5), inch_radial (12.00 R24). Mirrors importer/tire_validate.py.
   - Subsections inside tires.html: All tires | Motorcycle tires | Truck tires (?section=motorcycle|truck).
   - Also drives the home-page Tires tab form (#tires-home-form) on index.html. */
(function () {
  "use strict";
  var P = window.Partklo, T = P.T, esc = P.esc;
  function $(s, r) { return (r || document).querySelector(s); }

  P.TIRE_VTYPES = [
    ["passenger", "Cars / Passenger", "سيارات"], ["suv_4x4", "SUV / 4x4", "دفع رباعي"],
    ["motorcycle", "Motorcycles", "دراجات نارية"], ["trucks_vans", "Trucks & Vans", "شاحنات وفانات"],
    ["heavy_equipment", "Heavy Equipment", "معدات ثقيلة"]
  ];
  P.TIRE_SECTIONS = [["all", "All tires", "كل الإطارات", ""], ["motorcycle", "Motorcycle tires", "إطارات الدراجات النارية", "motorcycle"], ["truck", "Truck tires", "إطارات الشاحنات", "trucks_vans"]];
  P.TIRE_POSITIONS = [["front", "Front", "أمامي"], ["rear", "Rear", "خلفي"]];
  P.AXLE_POSITIONS = [["steer", "Steer", "توجيه"], ["drive", "Drive", "دفع"], ["trailer", "Trailer", "مقطورة"], ["all_position", "All position", "شامل"]];
  var SIZE_FORMATS = ["metric", "metric_zr", "inch_dash", "flotation", "inch_radial"];
  var FORMAT_VT = { metric_zr: ["motorcycle"], inch_dash: ["motorcycle"], flotation: ["trucks_vans"], inch_radial: ["trucks_vans"] };
  function label(list, k) { var c = list.filter(function (x) { return x[0] === k; })[0]; return c ? T(c[1], c[2]) : ""; }
  P.tireVTypeName = function (k) { var c = P.TIRE_VTYPES.filter(function (x) { return x[0] === k; })[0]; return c ? T(c[1], c[2]) : esc(k || ""); };
  function vtypeKeys() { return P.TIRE_VTYPES.map(function (c) { return c[0]; }); }
  function numStr(v) {
    if (v === null || v === undefined || typeof v === "boolean") return "";
    if (typeof v === "number") return String(v);
    return typeof v === "string" ? v.trim() : "";
  }
  function intOrNull(v) {
    if (typeof v === "boolean") return null;
    if (typeof v === "number") return Number.isInteger(v) ? v : null;
    if (typeof v === "string" && /^\d{1,4}$/.test(v.trim())) return parseInt(v.trim(), 10);
    return null;
  }
  function present(v) { return !(v === null || v === undefined || (typeof v === "string" && !v.trim())); }
  P.tireSizeFormat = function (it) { var f = it.size_format; return (f === undefined || f === null || (typeof f === "string" && !f.trim())) ? "metric" : f; };
  P.tireSize = function (it) {
    var f = P.tireSizeFormat(it), w = numStr(it.width), a = numStr(it.aspect), r = numStr(it.rim);
    if (f === "metric") return w + "/" + a + " R" + r;
    if (f === "metric_zr") return w + "/" + a + " ZR" + r;
    if (f === "inch_dash") return w + "-" + r;
    if (f === "inch_radial") return w + " R" + r;
    if (f === "flotation") return w + "R" + r;
    return numStr(it.size);
  };
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  P.tireDotCode = function (it) { return pad2(+it.dot_week) + String(+it.dot_year).slice(-2); };
  function compact(s) { return String(s || "").replace(/\s+/g, "").toUpperCase(); }
  function same(a, b) { return a !== "" && b !== "" && parseFloat(a) === parseFloat(b); }

  /* Parse a size text in any supported format. Returns {format, width, aspect, rim} or null.
     flotation / inch_radial share the notation, so they return format "no_aspect". */
  P.parseTireSize = function (s) {
    s = compact(s);
    if (!s) return null;
    var m = s.match(/^(\d{1,4}(?:\.\d{1,2})?)\/(\d{1,4}(?:\.\d{1,2})?)ZR(\d{1,2}(?:\.\d)?)$/);
    if (m) return { format: "metric_zr", width: m[1], aspect: m[2], rim: m[3] };
    m = s.match(/^(\d{1,4}(?:\.\d{1,2})?)\/(\d{1,4}(?:\.\d{1,2})?)R?(\d{1,2}(?:\.\d)?)$/);
    if (m) return { format: "metric", width: m[1], aspect: m[2], rim: m[3] };
    m = s.match(/^(\d{1,2}(?:\.\d{1,2})?)-(\d{1,2}(?:\.\d)?)$/);
    if (m) return { format: "inch_dash", width: m[1], aspect: "", rim: m[2] };
    m = s.match(/^(\d{1,2}(?:\.\d{1,2})?)R(\d{1,2}(?:\.\d)?)$/);
    if (m) return { format: "no_aspect", width: m[1], aspect: "", rim: m[2] };
    return null;
  };
  function sizeTextMatches(p, it) {
    var f = P.tireSizeFormat(it);
    var fmtOk = p.format === f || (p.format === "no_aspect" && (f === "flotation" || f === "inch_radial")) ||
      (p.format === "metric" && f === "metric");
    if (!fmtOk) return false;
    if (!same(p.width, numStr(it.width)) || !same(p.rim, numStr(it.rim))) return false;
    if (f === "metric" || f === "metric_zr") return same(p.aspect, numStr(it.aspect));
    return true;
  }

  /* Strict tire guard — mirrors importer/tire_validate.py. Returns a list of error codes (empty = valid). */
  P.validateTire = function (it) {
    var e = [];
    if (!it || typeof it !== "object") return ["not_object"];
    var yearNow = new Date().getFullYear(), vt = it.vehicle_type;
    if (it.part_type === "C") e.push("used_tire_banned");
    else if (it.part_type !== "A" && it.part_type !== "B") e.push("part_type_invalid");
    if (it.condition === "used") e.push("used_condition_banned");
    else if (it.condition !== "new") e.push("condition_invalid");
    var f = P.tireSizeFormat(it), w = numStr(it.width), a = numStr(it.aspect), r = numStr(it.rim);
    if (SIZE_FORMATS.indexOf(f) < 0) e.push("size_format_invalid");
    else {
      if (FORMAT_VT[f] && FORMAT_VT[f].indexOf(vt) < 0) e.push("size_format_vehicle_mismatch");
      var needsAspect = f === "metric" || f === "metric_zr";
      if (!(w && r) || (needsAspect && !a)) e.push("size_missing");
      else if (!needsAspect && a) e.push("size_invalid");
      else if (!(/^\d{1,4}(\.\d{1,2})?$/.test(w) && /^\d{1,2}(\.\d)?$/.test(r) && (!needsAspect || /^\d{1,4}(\.\d{1,2})?$/.test(a))) || +w <= 0 || +r <= 0 || (needsAspect && +a <= 0)) e.push("size_invalid");
      else if (typeof it.size === "string" && it.size.trim()) {
        var p = P.parseTireSize(it.size);
        var okFmt = p && (p.format === f || (p.format === "no_aspect" && (f === "flotation" || f === "inch_radial")));
        if (!okFmt || !same(p.width, w) || !same(p.rim, r) || (needsAspect && !same(p.aspect, a))) e.push("size_mismatch");
      }
    }
    if (!present(it.dot_week) || !present(it.dot_year)) e.push("dot_missing");
    else {
      var wi = intOrNull(it.dot_week), yi = intOrNull(it.dot_year);
      if (wi === null || yi === null || wi < 1 || wi > 53 || yi < 2000 || yi > yearNow) e.push("dot_invalid");
    }
    if (!(typeof it.brand === "string" && it.brand.trim())) e.push("brand_missing");
    if (!(typeof it.country_of_origin === "string" && it.country_of_origin.trim())) e.push("origin_missing");
    if (vtypeKeys().indexOf(vt) < 0) e.push("vehicle_type_invalid");
    var photos = Array.isArray(it.photo_urls) ? it.photo_urls.filter(function (p) { return typeof p === "string" && p.trim(); }) : [];
    if (photos.length < 1) e.push("photo_missing");
    if (present(it.tire_position)) {
      if (["front", "rear"].indexOf(it.tire_position) < 0) e.push("tire_position_invalid");
      else if (vt !== "motorcycle") e.push("tire_position_not_motorcycle");
    }
    if (present(it.ply_rating)) {
      if (!(typeof it.ply_rating === "string" && /^\d{1,2}PR$/.test(it.ply_rating.trim()))) e.push("ply_rating_invalid");
      else if (vt !== "trucks_vans") e.push("ply_rating_not_truck");
    }
    if (present(it.axle_position)) {
      if (["steer", "drive", "trailer", "all_position"].indexOf(it.axle_position) < 0) e.push("axle_position_invalid");
      else if (vt !== "trucks_vans") e.push("axle_position_not_truck");
    }
    return e;
  };
  P.isValidTire = function (it) { return P.validateTire(it).length === 0; };

  var trP;
  P.tireCatalog = function () {
    return trP || (trP = fetch(P.url("data/tires.public.json"), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : { items: [] }; }).then(function (d) {
      var all = d.items || [], ok = all.filter(function (i) { return P.isValidTire(i) && (!P.channelsValid || P.channelsValid(i)); });
      P.tireWithheldCount = all.length - ok.length;
      P.tireWithheld = all.filter(function (i) { return !(P.isValidTire(i) && (!P.channelsValid || P.channelsValid(i))); }).map(function (i) { return { id: i && i.id, errors: P.validateTire(i) }; });
      if (P.tireWithheldCount) console.warn("Partklo: " + P.tireWithheldCount + " tire listing(s) withheld: used (C), inconsistent, or missing mandatory tire data.");
      return ok;
    }).catch(function () { return []; }));
  };

  function uniq(a) { return Array.from(new Set(a.filter(function (x) { return x !== "" && x !== null && x !== undefined; }))); }
  function numSort(a, b) { return parseFloat(a) - parseFloat(b); }
  function sizeSort(a, b) { var pa = P.parseTireSize(a), pb = P.parseTireSize(b); return (parseFloat(pa.rim) - parseFloat(pb.rim)) || (parseFloat(pa.width) - parseFloat(pb.width)) || a.localeCompare(b); }
  function partTypeLabel(it) {
    if (it.part_type === "A") return T("A · New, global / OEM brand", "A · جديد، ماركة عالمية / أصلية");
    if (it.part_type === "B") return T("B · New, legal commercial brand", "B · جديد، ماركة تجارية قانونية");
    return "";
  }
  function typeBadge(it) { return '<span class="badge badge-new">' + partTypeLabel(it) + "</span>"; }
  function posBadges(it) {
    var s = "";
    if (present(it.tire_position)) s += '<span class="badge badge-pos" data-tire-position="' + esc(it.tire_position) + '">' + label(P.TIRE_POSITIONS, it.tire_position) + "</span>";
    if (present(it.axle_position)) s += '<span class="badge badge-pos" data-axle-position="' + esc(it.axle_position) + '">' + T("Axle: ", "المحور: ") + label(P.AXLE_POSITIONS, it.axle_position) + "</span>";
    return s;
  }
  function dotText(it) {
    return '<span class="mono ltr">DOT ' + esc(P.tireDotCode(it)) + "</span> — " +
      T("Week " + (+it.dot_week) + " / " + (+it.dot_year), "الأسبوع " + (+it.dot_week) + " / " + (+it.dot_year));
  }
  function loadPly(it) {
    var parts = [];
    if (present(it.load_speed_index)) parts.push(esc(it.load_speed_index));
    if (present(it.ply_rating)) parts.push(esc(it.ply_rating));
    return parts.join(" ");
  }

  /* ---------- cards ---------- */
  function tireCard(it) {
    var href = P.url("tires.html?id=" + encodeURIComponent(it.id));
    return '<article class="card" data-id="' + esc(it.id) + '" data-part-type="' + esc(it.part_type) + '" data-vehicle-type="' + esc(it.vehicle_type) + '" data-size="' + esc(P.tireSize(it)) + '" data-size-format="' + esc(P.tireSizeFormat(it)) + '" data-dot-year="' + esc(it.dot_year) + '">' +
      '<a class="card-media" href="' + href + '" tabindex="-1" aria-hidden="true"><img loading="lazy" src="' + esc(P.photo(it, 0)) + '" alt=""><div class="badges">' + P.sampleBadge(it) + "</div></a>" +
      '<div class="card-body"><div class="badges">' + typeBadge(it) + '<span class="badge">New / جديد</span>' + posBadges(it) + "</div>" +
      '<h3 class="card-title"><a href="' + href + '">' + esc(P.pick(it.name_en, it.name_ar)) + "</a></h3>" +
      '<div class="tire-size mono ltr">' + esc(P.tireSize(it)) + (loadPly(it) ? " " + loadPly(it) : "") + "</div>" +
      '<div class="meta"><span>' + P.tireVTypeName(it.vehicle_type) + "</span>" +
      "<span>" + T("DOT manufacturing date: ", "تاريخ الصنع DOT: ") + dotText(it) + "</span>" +
      "<span>" + T("Brand: ", "العلامة: ") + "<b>" + esc(it.brand) + "</b> · " + T("Origin: ", "بلد الصنع: ") + esc(it.country_of_origin) + "</span>" +
      "</div>" +
      '<div class="card-foot"><div class="price">' + P.money(it.price_aed) + (it.is_sample ? " <small>" + T("sample price", "سعر تجريبي") + "</small>" : "") + "</div>" +
      '<a class="btn btn-ghost btn-sm" href="' + href + '">' + T("View details", "عرض التفاصيل") + "</a></div>" +
      (it.stock_qty !== undefined && it.stock_qty !== null ? '<div class="faint stock-line" style="font-size:12.5px">' + T("Stock: ", "المخزون: ") + '<span class="ltr">' + (+it.stock_qty || 0) + "</span>" + (it.is_sample ? " · " + T("Sample data — pre-launch", "بيانات تجريبية للتوضيح فقط") : "") + "</div>" : "") +
      '<div class="wholesale-slot" data-wholesale-for="' + esc(it.id) + '"></div></div></article>';
  }

  /* ---------- detail ---------- */
  function tireDetail(it, cur) {
    var photos = (it.photo_urls || []).map(P.url);
    if (cur >= photos.length) cur = 0;
    var f = P.tireSizeFormat(it), hasAspect = f === "metric" || f === "metric_zr";
    var sec = it.vehicle_type === "motorcycle" ? "motorcycle" : (it.vehicle_type === "trucks_vans" ? "truck" : "");
    return '<nav class="crumbs" aria-label="Breadcrumb"><a href="' + P.url("tires.html") + '">' + T("Tires", "الإطارات") + "</a>" +
      (sec ? ' / <a href="' + P.url("tires.html?section=" + sec) + '">' + (sec === "motorcycle" ? T("Motorcycle tires", "إطارات الدراجات النارية") : T("Truck tires", "إطارات الشاحنات")) + "</a>" : "") +
      " / " + P.tireVTypeName(it.vehicle_type) + "</nav>" +
      '<div class="detail" id="tr-detail-card" data-id="' + esc(it.id) + '" data-part-type="' + esc(it.part_type) + '" data-size-format="' + esc(f) + '"><div><div class="gallery-main">' + (photos[cur] ? '<img src="' + esc(photos[cur]) + '" alt="' + esc(P.pick(it.name_en, it.name_ar)) + '">' : '<div class="slot-empty">' + T("Photo slot", "مكان صورة") + "</div>") + "</div>" +
      (photos.length > 1 ? '<div class="thumbs">' + photos.map(function (p, i) { return '<button type="button" data-tr-ph="' + i + '" aria-current="' + (i === cur) + '" aria-label="Photo ' + (i + 1) + '"><img src="' + esc(p) + '" alt=""></button>'; }).join("") + "</div>" : "") +
      '<div class="part-codes codes-under-photo" data-tire-codes><div class="part-code-row"><span>' + T("Tire size", "مقاس الإطار") + '</span><b class="mono ltr">' + esc(P.tireSize(it)) + "</b></div>" +
      '<div class="part-code-row"><span>' + T("DOT manufacturing date", "تاريخ الصنع DOT") + "</span><b>" + dotText(it) + "</b></div>" +
      (it.is_sample ? '<div class="part-code-note faint">' + T("Sample data — pre-launch", "بيانات تجريبية للتوضيح فقط") + "</div>" : "") + "</div>" +
      (it.is_sample ? '<p class="faint" style="margin-top:12px;font-size:13px">' + T("These are SAMPLE placeholder images.", "هذه صور توضيحية تجريبية.") + "</p>" : "") +
      "</div><div>" +
      '<div class="badges" style="margin-bottom:12px">' + typeBadge(it) + '<span class="badge">New / جديد</span>' + posBadges(it) + P.sampleBadge(it) + "</div>" +
      '<h2 style="font-size:clamp(24px,3.2vw,34px)">' + esc(P.pick(it.name_en, it.name_ar)) + "</h2>" +
      '<div class="price" style="font-size:30px">' + P.money(it.price_aed) + (it.is_sample ? " <small>" + T("sample price — example only", "سعر تجريبي — للتوضيح فقط") + "</small>" : "") + ' <small>' + T("retail per piece", "تجزئة للقطعة") + "</small></div>" +
      (it.stock_qty !== undefined && it.stock_qty !== null ? '<p class="faint stock-line" style="font-size:13px;margin:6px 0 0">' + T("Stock: ", "المخزون: ") + '<span class="ltr">' + (+it.stock_qty || 0) + "</span>" + (it.is_sample ? " · " + T("Sample data — pre-launch", "بيانات تجريبية للتوضيح فقط") : "") + "</p>" : "") +
      '<div class="wholesale-slot" data-wholesale-for="' + esc(it.id) + '"></div>' +
      '<table class="spec"><tbody>' +
      "<tr><th>" + (hasAspect ? T("Tire size (width / aspect / rim)", "مقاس الإطار (العرض / الارتفاع / الجنط)") : T("Tire size (width / rim)", "مقاس الإطار (العرض / الجنط)")) + '</th><td class="mono ltr">' + esc(P.tireSize(it)) + "</td></tr>" +
      "<tr><th>" + T("Width", "العرض") + '</th><td class="mono ltr">' + esc(it.width) + "</td></tr>" +
      (hasAspect ? "<tr><th>" + T("Aspect", "الارتفاع") + '</th><td class="mono ltr">' + esc(it.aspect) + "</td></tr>" : "") +
      "<tr><th>" + T("Rim", "مقاس الجنط") + '</th><td class="mono ltr">' + esc(it.rim) + "</td></tr>" +
      (present(it.load_speed_index) ? "<tr><th>" + T("Load / speed index", "مؤشر الحمولة / السرعة") + '</th><td class="mono ltr">' + esc(it.load_speed_index) + "</td></tr>" : "") +
      (present(it.ply_rating) ? "<tr><th>" + T("Ply (PR)", "تصنيف الطبقات") + '</th><td class="mono ltr">' + esc(it.ply_rating) + "</td></tr>" : "") +
      (present(it.axle_position) ? "<tr><th>" + T("Axle position", "موضع المحور") + "</th><td>" + label(P.AXLE_POSITIONS, it.axle_position) + "</td></tr>" : "") +
      (present(it.tire_position) ? "<tr><th>" + T("Tire position", "موقع الإطار") + "</th><td>" + label(P.TIRE_POSITIONS, it.tire_position) + "</td></tr>" : "") +
      "<tr><th>" + T("DOT manufacturing date", "تاريخ الصنع DOT") + "</th><td>" + dotText(it) + "</td></tr>" +
      "<tr><th>" + T("Vehicle type", "نوع المركبة") + "</th><td>" + P.tireVTypeName(it.vehicle_type) + "</td></tr>" +
      "<tr><th>" + T("Tire type", "نوع الإطار") + "</th><td>" + partTypeLabel(it) + "</td></tr>" +
      "<tr><th>" + T("Brand", "العلامة التجارية") + "</th><td>" + esc(it.brand) + "</td></tr>" +
      "<tr><th>" + T("Country of origin", "بلد الصنع") + "</th><td>" + esc(it.country_of_origin) + "</td></tr>" +
      "<tr><th>" + T("Condition", "الحالة") + "</th><td>New / جديد</td></tr>" +
      "<tr><th>" + T("Supplier", "المورّد") + "</th><td>" + P.supplierPublicLabel(it) + "</td></tr>" +
      "<tr><th>" + T("Availability", "التوفر") + "</th><td>" + (it.in_stock ? T("In stock per supplier's last update", "متوفر حسب آخر تحديث من المورّد") : T("Out of stock", "غير متوفر")) + "</td></tr>" +
      "</tbody></table>" +
      P.listingInquiry(it, "tires.html") +
      '<div class="notice" style="margin-bottom:16px"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg><div><p>' +
      T("Check the tire size and the DOT manufacturing date with Partklo before ordering. Ordering and payments are not live (pre-launch).", "تأكد من مقاس الإطار وتاريخ الصنع DOT مع Partklo قبل الطلب. الطلب والدفع غير مفعّلين (قبل الإطلاق).") + "</p></div></div>" +
      '<p class="faint" style="font-size:13.5px">' + T("New tires only: used tires are not listed, for road safety and compliance reasons. Counterfeit or fake-branded tires are strictly prohibited.", "إطارات جديدة فقط: لا تُعرض الإطارات المستعملة، لاعتبارات السلامة المرورية والمطابقة. ويُمنع منعاً باتاً بيع الإطارات المقلّدة أو التي تحمل علامة تجارية مزيفة.") + "</p>" +
      '<a class="btn btn-ghost btn-sm" href="' + P.url("tires.html" + (sec ? "?section=" + sec : "")) + '">' + T("← Back to tire listings", "→ رجوع لقائمة الإطارات") + "</a>" +
      "</div></div>";
  }

  function vtypeOptions(sel, cur) {
    sel.innerHTML = '<option value="">—</option>' + P.TIRE_VTYPES.map(function (c) { return '<option value="' + c[0] + '">' + esc(c[1] + " / " + c[2]) + "</option>"; }).join("");
    sel.value = cur || "";
  }
  function sectionVT(sec) { return sec === "motorcycle" ? "motorcycle" : (sec === "truck" ? "trucks_vans" : ""); }

  /* ---------- tires page ---------- */
  function tiresPage() {
    var qs = new URLSearchParams(location.search);
    var st = { section: qs.get("section") || "all", size: qs.get("size") || "", width: qs.get("width") || "", aspect: qs.get("aspect") || "", rim: qs.get("rim") || "",
      vtype: qs.get("vehicle_type") || "", brand: qs.get("brand") || "", dotYear: qs.get("dot_year") || "", partType: qs.get("part_type") || "",
      position: qs.get("tire_position") || "", axle: qs.get("axle_position") || "", ply: qs.get("ply_rating") || "" };
    var detailId = qs.get("id") || "", photoCur = 0;
    if (["all", "motorcycle", "truck"].indexOf(st.section) < 0) st.section = "all";
    if (vtypeKeys().indexOf(st.vtype) < 0) st.vtype = "";
    if (["A", "B"].indexOf(st.partType) < 0) st.partType = "";   /* C or anything else is never offered as a filter */
    if (!/^\d{4}$/.test(st.dotYear)) st.dotYear = "";
    if (["front", "rear"].indexOf(st.position) < 0) st.position = "";
    if (["steer", "drive", "trailer", "all_position"].indexOf(st.axle) < 0) st.axle = "";

    P.tireCatalog().then(function (allItems) {
      var items = allItems;
      /* Item 18: only tires eligible for the selected trade channel. */
      function applyChannel() { items = P.channel ? allItems.filter(function (i) { return P.inChannel(i, P.channel); }) : []; }
      function drawSwitcher() { P.renderChannelSwitcher($("#channel-switcher"), { counts: P.channelCounts(allItems) }); }
      applyChannel(); drawSwitcher();
      var withheldShown = P.tireWithheldCount || 0;
      function inSection(i) { var v = sectionVT(st.section); return !v || i.vehicle_type === v; }
      var secItems = function () { return items.filter(inSection); };
      function fillSizes() {
        var s = secItems();
        P.fillSelect($("#tr-width"), uniq(s.map(function (i) { return numStr(i.width); })).sort(numSort));
        P.fillSelect($("#tr-aspect"), uniq(s.map(function (i) { return numStr(i.aspect); })).sort(numSort));
        P.fillSelect($("#tr-rim"), uniq(s.map(function (i) { return numStr(i.rim); })).sort(numSort));
        $("#tr-width").value = st.width; $("#tr-aspect").value = st.aspect; $("#tr-rim").value = st.rim;
        var dl = $("#tr-size-list");
        if (dl) dl.innerHTML = uniq(s.map(function (i) { return P.tireSize(i); })).sort(sizeSort).map(function (x) { return '<option value="' + esc(x) + '"></option>'; }).join("");
      }
      function fillBrands() {
        var b = uniq(secItems().map(function (i) { return i.brand; })).sort();
        if (st.brand && b.indexOf(st.brand) < 0) st.brand = "";
        P.fillSelect($("#tr-brand"), b);
        $("#tr-brand").value = st.brand;
      }
      function fillYears() {
        P.fillSelect($("#tr-dot-year"), uniq(secItems().map(function (i) { return String(i.dot_year); })).sort().reverse());
        $("#tr-dot-year").value = st.dotYear;
      }
      function fillPly() {
        P.fillSelect($("#tr-ply"), uniq(secItems().map(function (i) { return i.ply_rating || ""; })).sort(numSort));
        $("#tr-ply").value = st.ply;
      }
      function drawSections() {
        var counts = { all: items.length, motorcycle: items.filter(function (i) { return i.vehicle_type === "motorcycle"; }).length, truck: items.filter(function (i) { return i.vehicle_type === "trucks_vans"; }).length };
        $("#tr-sections").innerHTML = P.TIRE_SECTIONS.map(function (s) {
          var href = P.url("tires.html" + (s[0] === "all" ? "" : "?section=" + s[0]));
          return '<a class="tire-section-tab" role="tab" data-tr-section="' + s[0] + '" href="' + href + '" aria-selected="' + (st.section === s[0]) + '">' + T(s[1], s[2]) + ' <span class="faint">(' + counts[s[0]] + ")</span></a>";
        }).join("");
        var mc = st.section === "motorcycle", tk = st.section === "truck";
        $("#tr-position-field").hidden = !mc; $("#tr-axle-field").hidden = !tk; $("#tr-ply-field").hidden = !tk;
        var vtf = $("#tr-vtype-field"); vtf.hidden = mc || tk;
        var intro = $("#tr-section-intro");
        if (mc) intro.innerHTML = T("Motorcycle tires subsection — new only. Size formats: metric R (e.g. 120/70 R17), ZR (e.g. 120/70 ZR17, 180/55 ZR17) and inch (e.g. 3.00-18, 4.00-18). Filter by front / rear where listed.", "قسم إطارات الدراجات النارية — جديدة فقط. صيغ المقاسات: المتري R (مثال: 120/70 R17)، وZR (مثال: 120/70 ZR17، 180/55 ZR17)، والإنش (مثال: 3.00-18، 4.00-18). فلترة حسب أمامي / خلفي حيثما هو مذكور.");
        else if (tk) intro.innerHTML = T("Truck tires subsection — new only. Size formats: metric commercial (e.g. 295/80 R22.5, 315/80 R22.5, 385/65 R22.5), flotation (e.g. 11R22.5) and inch radial (e.g. 12.00 R24). Filter by axle position (steer / drive / trailer / all position) and ply (PR) where listed.", "قسم إطارات الشاحنات — جديدة فقط. صيغ المقاسات: المتري التجاري (مثال: 295/80 R22.5، 315/80 R22.5، 385/65 R22.5)، والفلوتشن (مثال: 11R22.5)، والإنش الشعاعي (مثال: 12.00 R24). فلترة حسب موضع المحور (توجيه / دفع / مقطورة / شامل) وتصنيف الطبقات حيثما هو مذكور.");
        else intro.innerHTML = "";
        intro.hidden = !(mc || tk);
        var h = $("#tr-title");
        if (h) h.innerHTML = mc ? T("Motorcycle tires <em>from the UAE</em>", "إطارات الدراجات النارية <em>من دولة الإمارات</em>") : (tk ? T("Truck tires <em>from the UAE</em>", "إطارات الشاحنات <em>من دولة الإمارات</em>") : T("New tires <em>from the UAE</em>", "إطارات جديدة <em>من دولة الإمارات</em>"));
      }
      function syncControls() {
        fillSizes(); fillBrands(); fillYears(); fillPly();
        vtypeOptions($("#tr-vtype"), st.vtype);
        $("#tr-size").value = st.size; $("#tr-part-type").value = st.partType;
        $("#tr-position").value = st.position; $("#tr-axle").value = st.axle;
        drawSections();
      }
      syncControls();

      function sizeOk() {
        var msg = $("#tr-size-msg");
        if (!st.size.trim()) { msg.innerHTML = ""; return null; }
        var p = P.parseTireSize(st.size);
        if (!p) { msg.innerHTML = '<span class="err-text">' + T("Tire size not recognized. Examples: 265/65 R17, 120/70 ZR17, 3.00-18, 295/80 R22.5, 11R22.5, 12.00 R24", "مقاس الإطار غير معروف. أمثلة: 265/65 R17، 120/70 ZR17، 3.00-18، 295/80 R22.5، 11R22.5، 12.00 R24") + "</span>"; return false; }
        msg.innerHTML = "";
        return p;
      }
      function match(i) {
        if (!inSection(i)) return false;
        if (st.size.trim()) {
          var p = P.parseTireSize(st.size);
          if (!p || !sizeTextMatches(p, i)) return false;
        }
        if (st.width && !same(st.width, numStr(i.width))) return false;
        if (st.aspect && !same(st.aspect, numStr(i.aspect))) return false;
        if (st.rim && !same(st.rim, numStr(i.rim))) return false;
        if (st.vtype && !sectionVT(st.section) && i.vehicle_type !== st.vtype) return false;
        if (st.brand && i.brand !== st.brand) return false;
        if (st.dotYear && String(i.dot_year) !== st.dotYear) return false;
        if (st.partType && i.part_type !== st.partType) return false;
        if (st.section === "motorcycle" && st.position && i.tire_position !== st.position) return false;
        if (st.section === "truck" && st.axle && i.axle_position !== st.axle) return false;
        if (st.section === "truck" && st.ply && i.ply_rating !== st.ply) return false;
        return true;
      }
      function chips() {
        var box = $("#tr-chips");
        if (sectionVT(st.section)) { box.innerHTML = ""; box.hidden = true; return; }
        box.hidden = false;
        var saved = st.vtype, counts = {};
        st.vtype = "";
        items.filter(match).forEach(function (i) { counts[i.vehicle_type] = (counts[i.vehicle_type] || 0) + 1; });
        st.vtype = saved;
        box.innerHTML = '<button type="button" class="chip" data-tr-vt="" aria-pressed="' + (!st.vtype) + '">' + T("All", "الكل") + "</button>" +
          P.TIRE_VTYPES.map(function (c) { return '<button type="button" class="chip" data-tr-vt="' + c[0] + '" aria-pressed="' + (st.vtype === c[0]) + '">' + T(c[1], c[2]) + " <span class=\"faint\">(" + (counts[c[0]] || 0) + ")</span></button>"; }).join("");
      }
      function drawDetail() {
        var wrap = $("#tr-detail-wrap"), root = $("#tr-detail");
        if (!detailId) { wrap.hidden = true; root.innerHTML = ""; return; }
        var it = allItems.filter(function (i) { return i.id === detailId; })[0];
        wrap.hidden = false;
        if (it && !P.inChannel(it, P.channel)) {
          root.innerHTML = P.channelBlockHtml(it, P.channel, "tires.html");
          return;
        }
        root.innerHTML = it ? tireDetail(it, photoCur) : '<div class="empty" id="tr-not-found">' + T("Tire listing not found or not available (the Tires section lists new tires only).", "الإطار غير موجود أو غير متاح (قسم الإطارات يعرض الإطارات الجديدة فقط).") + "</div>";
        root.querySelectorAll("[data-tr-ph]").forEach(function (b) { b.addEventListener("click", function () { photoCur = +b.dataset.trPh; drawDetail(); }); });
      }
      function draw() {
        var ok = sizeOk();
        chips();
        var res = ok === false ? [] : items.filter(match);
        $("#tr-count").innerHTML = P.channelBadge() + " " + T(res.length + " tire(s) — sample data — pre-launch", res.length + " إطار — بيانات تجريبية للتوضيح فقط — قبل الإطلاق");
        $("#tr-results").innerHTML = res.length ? res.map(tireCard).join("") : '<div class="empty">' + T("No tires match these filters.", "لا توجد إطارات تطابق هذه الفلاتر.") + "</div>";
        var wh = $("#tr-withheld");
        if (withheldShown) { wh.hidden = false; wh.innerHTML = T(withheldShown + " listing(s) withheld by the new-tires-only check.", "تم حجب " + withheldShown + " عرض بسبب فحص الإطارات الجديدة فقط."); }
        drawDetail();
      }
      function setSection(sec, push) {
        st.section = sec; st.vtype = ""; st.position = ""; st.axle = ""; st.ply = ""; st.width = ""; st.aspect = ""; st.rim = ""; st.brand = "";
        if (push && window.history && history.pushState) history.pushState(null, "", P.withChannel(P.url("tires.html" + (sec === "all" ? "" : "?section=" + sec))) + (detailId ? (sec === "all" ? "?" : "&") + "id=" + encodeURIComponent(detailId) : ""));
        syncControls(); draw();
      }
      $("#tr-sections").addEventListener("click", function (e) {
        var a = e.target.closest("[data-tr-section]"); if (!a) return;
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault(); setSection(a.dataset.trSection, true);
      });
      window.addEventListener("popstate", function () {
        var s = new URLSearchParams(location.search).get("section") || "all";
        setSection(["motorcycle", "truck"].indexOf(s) >= 0 ? s : "all", false);
      });
      $("#tr-filters").addEventListener("input", function (e) { if (e.target.id === "tr-size") { st.size = e.target.value; draw(); } });
      $("#tr-filters").addEventListener("change", function (e) {
        var t = e.target;
        if (t.id === "tr-size") { st.size = t.value; draw(); return; }
        if (t.tagName !== "SELECT") return;
        if (t.id === "tr-width") st.width = t.value;
        if (t.id === "tr-aspect") st.aspect = t.value;
        if (t.id === "tr-rim") st.rim = t.value;
        if (t.id === "tr-vtype") st.vtype = t.value;
        if (t.id === "tr-brand") st.brand = t.value;
        if (t.id === "tr-dot-year") st.dotYear = t.value;
        if (t.id === "tr-part-type") st.partType = t.value;
        if (t.id === "tr-position") st.position = t.value;
        if (t.id === "tr-axle") st.axle = t.value;
        if (t.id === "tr-ply") st.ply = t.value;
        draw();
      });
      $("#tr-filters").addEventListener("submit", function (e) { e.preventDefault(); });
      $("#tr-chips").addEventListener("click", function (e) {
        var c = e.target.closest("[data-tr-vt]"); if (!c) return;
        st.vtype = c.dataset.trVt; $("#tr-vtype").value = st.vtype; draw();
      });
      $("#tr-reset").addEventListener("click", function () {
        st = { section: st.section, size: "", width: "", aspect: "", rim: "", vtype: "", brand: "", dotYear: "", partType: "", position: "", axle: "", ply: "" };
        syncControls(); draw();
      });
      document.addEventListener("partklo:lang", function () { syncControls(); draw(); });
      draw();
      if (detailId) { var w = $("#tr-detail-wrap"); if (w && !w.hidden) w.scrollIntoView({ block: "start" }); }
    });
  }

  /* ---------- home Tires tab form ---------- */
  function homeTireForm() {
    var hf = $("#tires-home-form");
    if (!hf) return;
    P.tireCatalog().then(function (allHomeItems) {
      var items = allHomeItems;
      function applyHomeChannel() { items = P.channel ? allHomeItems.filter(function (i) { return P.inChannel(i, P.channel); }) : []; }
      applyHomeChannel();
      vtypeOptions($("#th-vtype"), "");
      var secSel = $("#th-section");
      function pool() { var v = sectionVT(secSel ? secSel.value : ""); return items.filter(function (i) { return !v || i.vehicle_type === v; }); }
      function fillLists() {
        var s = pool();
        P.fillSelect($("#th-brand"), uniq(s.map(function (i) { return i.brand; })).sort());
        P.fillSelect($("#th-dot-year"), uniq(s.map(function (i) { return String(i.dot_year); })).sort().reverse());
        var dl = $("#th-size-list");
        if (dl) dl.innerHTML = uniq(s.map(function (i) { return P.tireSize(i); })).sort(sizeSort).map(function (x) { return '<option value="' + esc(x) + '"></option>'; }).join("");
        var v = sectionVT(secSel ? secSel.value : "");
        if (v) $("#th-vtype").value = v;
        $("#th-vtype").disabled = !!v;
      }
      fillLists();
      document.addEventListener("partklo:channel", fillLists);
      if (secSel) secSel.addEventListener("change", fillLists);
      document.querySelectorAll("[data-th-section-link]").forEach(function (a) {
        a.addEventListener("click", function () { /* plain links to tires.html?section=… */ });
      });
      hf.addEventListener("submit", function (e) {
        e.preventDefault();
        var msg = $("#th-size-msg"), size = $("#th-size").value.trim();
        msg.innerHTML = "";
        if (size && !P.parseTireSize(size)) { msg.innerHTML = '<span class="err-text">' + T("Tire size not recognized. Examples: 265/65 R17, 120/70 ZR17, 3.00-18, 295/80 R22.5, 11R22.5, 12.00 R24", "مقاس الإطار غير معروف. أمثلة: 265/65 R17، 120/70 ZR17، 3.00-18، 295/80 R22.5، 11R22.5، 12.00 R24") + "</span>"; return; }
        var p = new URLSearchParams();
        var sec = secSel ? secSel.value : "";
        if (sec === "motorcycle" || sec === "truck") p.set("section", sec);
        if (size) p.set("size", size);
        if ($("#th-vtype").value && !sec) p.set("vehicle_type", $("#th-vtype").value);
        if ($("#th-brand").value) p.set("brand", $("#th-brand").value);
        if ($("#th-dot-year").value) p.set("dot_year", $("#th-dot-year").value);
        location.href = P.withChannel(P.url("tires.html" + (p.toString() ? "?" + p.toString() : "")));
      });
    });
  }

  P.ready.then(function () {
    var p = document.body.getAttribute("data-page");
    if (p === "tires") tiresPage();
    if (p === "home") homeTireForm();
  });
})();
