/* Items 22-23: local UAE delivery (local_uae channel ONLY). DEVELOPMENT ONLY.
   One server endpoint (POST /api/local-delivery/quote) prices delivery for order-preview, checkout and the
   pre-payment confirmation, so client and server always agree:
   - chargeable weight of a shipment = max(sum of actual weights x quantity, sum of volumetric weights x quantity)
   - listings from the same supplier (grouped server-side) going to the same buyer = ONE shipment, priced once
   - different suppliers = separate shipments with neutral labels "Shipment 1" / «الشحنة 1»
   - grand total = sum of part prices + sum of shipment fees
   Experimental estimates are labelled as such and are never presented as a delivery company's price. */
(function () {
  "use strict";
  var P = window.Partklo;
  if (!P) return;
  var T = P.T, esc = P.esc;

  /* items: [{part_id, quantity}], selections: {"1": option_id} */
  P.localShipmentsQuote = function (items, emirate, selections) {
    return fetch("/api/local-delivery/quote", {
      method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trade_channel: "local_uae", delivery_emirate: emirate || "", items: items, selections: selections || {} })
    }).then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); });
  };

  /* Local-channel lines for checkout: cart lines (with quantity) + optional ?id=, only listings eligible for local_uae. */
  P.localDeliveryLines = function () {
    var qid = new URLSearchParams(location.search).get("id") || "";
    return Promise.all([P.catalog(),
      fetch(P.url("data/heavy_equipment.public.json"), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : { items: [] }; }).catch(function () { return { items: [] }; }),
      fetch(P.url("data/tires.public.json"), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : { items: [] }; }).catch(function () { return { items: [] }; })
    ]).then(function (r) {
      var all = [].concat(r[0], r[1].items || [], r[2].items || []);
      var qty = {};
      P.cart.get().forEach(function (x) { qty[x.id] = x.qty; });
      var ids = P.cart.get().map(function (x) { return x.id; });
      if (qid && ids.indexOf(qid) < 0) { ids.push(qid); qty[qid] = 1; }
      var seen = {};
      return ids.map(function (id) { return all.filter(function (i) { return i.id === id; })[0]; })
        .filter(function (i) { if (!i || seen[i.id] || !P.inChannel(i, "local_uae")) return false; seen[i.id] = 1; return true; })
        .map(function (i) { return { part_id: i.id, quantity: qty[i.id] || 1 }; });
    });
  };

  P.localDeliveryAttrsHtml = function (it) {
    var d = it && it.local_delivery;
    if (!d || P.channel !== "local_uae") return "";
    var dims = (d.dimensions_cm || []).map(function (x) { return String(x).replace(/\.0$/, ""); }).join(" × ");
    return '<div class="ld-attrs faint" data-local-delivery-attrs="1" style="font-size:12.5px;margin-top:6px;overflow-wrap:anywhere">' +
      T("Supplier emirate: ", "إمارة المورّد: ") + "<b>" + esc(P.pick(d.supplier_emirate_en, d.supplier_emirate_ar)) + "</b> · " +
      T("Weight: ", "الوزن: ") + '<b class="ltr">' + esc(d.weight_kg) + " kg</b> · " +
      T("Dimensions: ", "الأبعاد: ") + '<b class="ltr">' + esc(dims) + " cm</b> · " +
      T("Chargeable weight: ", "الوزن المحتسب: ") + '<b class="ltr">' + esc(d.chargeable_kg) + " kg</b>" +
      (d.is_sample ? ' <span class="badge badge-sample">' + T("Sample data — pre-launch", "بيانات تجريبية للتوضيح فقط") + "</span>" : "") +
      "</div>";
  };

  function fmtKg(x) { return String(x).replace(/\.0+$/, ""); }
  function money(x) { return x === null || x === undefined ? "—" : P.money(x); }

  /* state: { emirate, quote: {status,data}|null, loading } ; opts: { namePrefix, idPrefix } */
  P.localShipmentsHtml = function (state, opts) {
    opts = opts || {};
    var np = opts.namePrefix || "shipping";
    if (!state.emirate) {
      return '<p class="faint ld-hint" style="font-size:12.5px;margin:4px 0">' + T("Choose the delivery emirate to see the shipments, delivery options and prices.", "اختر إمارة التوصيل لعرض الشحنات وخيارات التوصيل وأسعارها.") + "</p>";
    }
    if (state.loading || !state.quote) {
      return '<p class="faint ld-hint" style="font-size:12.5px;margin:4px 0">' + T("Calculating delivery…", "جارٍ حساب التوصيل…") + "</p>";
    }
    var q = state.quote.data || {};
    if (state.quote.status !== 200 || !q.ok) {
      return '<p class="ld-error" style="font-size:12.5px;margin:4px 0;color:#b42318">' + esc(P.pick(q.error_en || q.error || "", q.error_ar || q.error_en || q.error || "")) + "</p>";
    }
    var h = (q.shipments || []).map(function (s, idx) {
      var w = s.weights || {};
      var box = '<div class="ld-shipment" data-shipment="' + s.shipment_no + '">' +
        '<h3 class="ld-shipment-title" style="font-size:15px;margin:10px 0 4px">' + esc(P.pick(s.label_en, s.label_ar)) +
        ' <small class="faint" style="font-weight:400">(' + T(s.lines.length + (s.lines.length === 1 ? " item" : " items"), s.lines.length + (s.lines.length === 1 ? " قطعة" : " قطع")) + ")</small></h3>" +
        '<ul class="ld-lines" style="margin:0 0 6px;padding-inline-start:18px;font-size:12.5px">' + s.lines.map(function (l) {
          return '<li style="overflow-wrap:anywhere">' + esc(P.pick(l.name_en, l.name_ar)) + ' <span class="mono ltr faint">' + esc(l.part_number) + "</span> · " +
            T("Qty ", "الكمية ") + '<span class="ltr">' + esc(l.quantity) + "</span> · " + '<span class="ltr">' + P.money(l.line_total_aed) + "</span> · " +
            T("weight ", "الوزن ") + '<span class="ltr">' + esc(fmtKg(l.line_actual_kg)) + " kg</span></li>";
        }).join("") + "</ul>" +
        '<div class="ld-route faint" data-route-class="' + esc(s.route_class) + '" style="font-size:12.5px;margin:2px 0 6px;overflow-wrap:anywhere">' +
        T("Supplier emirate: ", "إمارة المورّد: ") + "<b>" + esc(P.pick(s.supplier_emirate_en, s.supplier_emirate_ar)) + "</b> → " +
        T("Delivery emirate: ", "إمارة التوصيل: ") + "<b>" + esc(P.pick(q.buyer_emirate_en, q.buyer_emirate_ar)) + "</b><br>" +
        T("Route: ", "المسار: ") + "<b>" + esc(P.pick(s.route_class_en, s.route_class_ar)) + "</b> · " +
        T("Shipment chargeable weight: ", "الوزن المحتسب للشحنة: ") + '<b class="ltr">' + esc(fmtKg(w.chargeable_kg)) + " kg</b> " +
        '<span>(' + T("actual ", "الفعلي ") + '<span class="ltr">' + esc(fmtKg(w.actual_kg)) + " kg</span>, " +
        T("volumetric ", "الحجمي ") + '<span class="ltr">' + esc(fmtKg(w.volumetric_kg)) + " kg</span>)</span>" +
        (s.delivery_data_sample ? ' <span class="badge badge-sample">' + T("Sample data — pre-launch", "بيانات تجريبية للتوضيح فقط") + "</span>" : "") +
        (s.consolidated ? '<div class="ld-consolidation" style="margin-top:4px">' + esc(P.pick(s.consolidation_note_en, s.consolidation_note_ar)) + "</div>" : "") +
        "</div>" +
        '<fieldset class="op-fieldset ld-box" id="' + esc(idx === 0 ? (opts.firstId || np + "-box") : np + "-box-" + s.shipment_no) + '" data-channel="local_uae"><legend>' +
        T("Delivery option for ", "خيار التوصيل لـ ") + esc(P.pick(s.label_en, s.label_ar)) + "</legend>";
      var options = s.options || [];
      if (!options.length) {
        box += '<p class="ld-none" style="font-size:12.5px;margin:4px 0">' + T("No delivery option is available for this route from an approved source.", "لا يوجد خيار توصيل متاح لهذا المسار من مصدر معتمد.") + "</p>";
      }
      options.forEach(function (o) {
        var company = o.company_id ? P.pick(o.company_name_en, o.company_name_ar) + " · " : "";
        box += '<label class="op-radio ld-option" data-price-source="' + esc(o.price_source) + '"><input type="radio" name="' + esc(s.shipment_no === 1 ? np : np + "-" + s.shipment_no) + '" value="' + esc(o.id) + '"' + (s.selected_option_id === o.id ? " checked" : "") + ">" +
          '<span style="min-width:0;overflow-wrap:anywhere"><strong>' + esc(company + P.pick(o.label_en, o.label_ar)) + '</strong> <small class="ltr faint">(' + P.money(o.price_aed) + ")</small>" +
          '<small class="faint ld-source">' + esc(P.pick(o.price_source_label_en, o.price_source_label_ar)) +
          (o.is_cheapest && options.length > 1 ? " · " + T("Cheapest", "الأرخص") : "") + "</small></span></label>";
      });
      if (s.experimental_estimate_used && options.length) {
        box += '<p class="faint ld-exp-note" style="font-size:12px;margin:6px 0 0;overflow-wrap:anywhere">' + esc(P.pick(options[0].note_en || "", options[0].note_ar || "")) + "</p>";
      }
      if (!s.express_available) {
        box += '<p class="faint ld-express-note" style="font-size:12px;margin:4px 0 0">' + T("Same-day / express delivery is not shown for this route: no documented coverage.", "لا يُعرض التوصيل السريع / في نفس اليوم لهذا المسار: لا توجد تغطية موثقة.") + "</p>";
      }
      box += "</fieldset>" +
        '<div class="sum-row ld-fee"><span>' + T("Delivery fee for ", "أجرة توصيل ") + esc(P.pick(s.label_en, s.label_ar)) + T(" (charged once)", " (مرة واحدة)") + '</span><span class="ltr">' + money(s.selected_fee_aed) + "</span></div>" +
        "</div>";
      return box;
    }).join("");
    h += '<div class="op-summary ld-totals" id="' + esc(opts.totalsId || "ld-totals") + '">' +
      '<div class="sum-row"><span>' + T("Parts total (sample)", "مجموع أسعار القطع (تجريبي)") + '</span><span class="ltr">' + money(q.parts_total_aed) + "</span></div>" +
      '<div class="sum-row"><span>' + T("Delivery total (sum of shipment fees)", "إجمالي التوصيل (مجموع أجور الشحنات)") + '</span><span class="ltr">' + money(q.delivery_total_aed) + "</span></div>" +
      '<div class="sum-row"><span>' + T("Platform service fee", "رسوم خدمة المنصة") + '</span><span>' + T("Shown once ordering goes live", "تُعرض عند تفعيل الطلبات") + "</span></div>" +
      '<div class="sum-row total"><span>' + T("Grand total (sample — no payment taken)", "الإجمالي الكلي (تجريبي — بدون دفع)") + '</span><span class="ltr">' + money(q.grand_total_aed) + "</span></div>" +
      "</div>";
    return h;
  };

  /* Selected option id of shipment 1 (used by the single-listing confirmation step). */
  P.localFirstShipmentOption = function (state) {
    var q = state.quote && state.quote.status === 200 && state.quote.data && state.quote.data.ok ? state.quote.data : null;
    return q && q.shipments && q.shipments[0] ? (q.shipments[0].selected_option_id || "") : "";
  };
})();
