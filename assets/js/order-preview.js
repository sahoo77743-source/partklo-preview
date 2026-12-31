/* Pre-payment confirmation & optional customs-clearing dev prototype. DEVELOPMENT ONLY. */
(function () {
  "use strict";
  var P = window.Partklo;
  if (!P) return;
  var T = P.T, esc = P.esc;
  function $(s, r) { return (r || document).querySelector(s); }

  /* Item 18: shipping / delivery and clearing options are channel-locked (P.CHANNEL_SHIPPING / P.CHANNEL_CLEARING). */
  function shipList(ch) { return (P.CHANNEL_SHIPPING && P.CHANNEL_SHIPPING[ch]) || []; }
  function clrList(ch) { return (P.CHANNEL_CLEARING && P.CHANNEL_CLEARING[ch]) || []; }
  function needsConsent(ch, clr) { var c = clrList(ch).filter(function (x) { return x.id === clr; })[0]; return !!(c && c.consent); }
  function loadAll() {
    return Promise.all([P.catalog(),
      fetch(P.url("data/heavy_equipment.public.json"), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : { items: [] }; }).catch(function () { return { items: [] }; }),
      fetch(P.url("data/tires.public.json"), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : { items: [] }; }).catch(function () { return { items: [] }; })
    ]).then(function (r) {
      var cars = r[0].map(function (i) { return { it: i, section: "cars" }; });
      var he = (r[1].items || []).filter(P.isConsistent).map(function (i) { return { it: i, section: "heavy_equipment" }; });
      var tr = (r[2].items || []).filter(function (i) { return P.isValidTire ? P.isValidTire(i) : true; }).map(function (i) { return { it: i, section: "tires" }; });
      return cars.concat(he, tr).filter(function (x) { return P.channelsValid(x.it); });
    });
  }

  function init() {
    var root = $("#op-root");
    if (!root) return;
    var qs = new URLSearchParams(location.search);
    var hs = new URLSearchParams((location.hash || "").replace(/^#/, ""));
    var partId = qs.get("id") || "";

    var st = {
      item: null,
      vin: hs.get("vin") || "JN1TANY62U0123456",
      email: "buyer.sample@example.com",
      channel: P.channel,
      section: "cars",
      shipping: "",
      clearing: "",
      emirate: "",
      consent: false,
      blocked: false,
      prepared: null,
      confirmedRecord: null,
      gateResponse: null,
      err: ""
    };

    loadAll().then(function (all) {
      var hit = partId ? all.filter(function (x) { return x.it.id === partId; })[0] : all.filter(function (x) { return x.section === "cars" && P.inChannel(x.it, st.channel); })[0];
      if (!hit) {
        root.innerHTML = '<div class="empty">' + T("No sample part found.", "لم يتم العثور على قطعة تجريبية.") + "</div>";
        return;
      }
      st.item = hit.it; st.section = hit.section;
      /* Item 18: frontend block when the listing is not eligible for the requested channel (server also returns 422). */
      if (!st.channel || !P.inChannel(st.item, st.channel)) {
        st.blocked = true;
        root.innerHTML = P.channelBlockHtml(st.item, st.channel, st.section === "heavy_equipment" ? "heavy-equipment.html" : (st.section === "tires" ? "tires.html" : "catalog.html"));
        document.addEventListener("partklo:lang", function () { root.innerHTML = P.channelBlockHtml(st.item, st.channel, "catalog.html"); });
        return;
      }
      st.shipping = st.channel === "local_uae" ? "" : shipList(st.channel)[0].id;
      /* Item 22: local delivery quote state (local_uae only). */
      st.ld = { emirate: "", quote: null, loading: false, seq: 0, selections: {} };
      st.qty = 1;
      /* Item 23: optional extra local lines, e.g. &items=<part_id>:<qty>,<part_id>:<qty> (sample demo of shipment grouping). */
      st.extra = (qs.get("items") || "").split(",").map(function (x) { var p = x.split(":"); return { part_id: (p[0] || "").trim(), quantity: p[1] ? parseInt(p[1], 10) : 1 }; })
        .filter(function (x) { return x.part_id && x.part_id !== st.item.id; });
      st.clearing = clrList(st.channel).length ? clrList(st.channel)[0].id : "not_applicable";
      if (st.section !== "cars") st.vin = hs.get("serial") || "";
      render();
      document.addEventListener("partklo:lang", render);
    });

    function render() {
      var it = st.item;
      var used = it.condition === "used";
      var photo = P.photo(it, 0);
      var isLocal = st.channel === "local_uae";
      var SHIPPING = isLocal ? [] : shipList(st.channel);
      var shObj = isLocal ? null : (SHIPPING.filter(function (s) { return s.id === st.shipping; })[0] || SHIPPING[0]);
      var shipAmt = isLocal ? null : shObj.aed;
      var totalEst = isLocal ? null : (it.price_aed || 0) + shipAmt;
      var snippet = window.PartkloDiagram ? window.PartkloDiagram.renderSnippet(it.category) : "";

      var emailPreviewHtml = "";
      if (st.prepared) {
        var pr = st.prepared;
        var snap = pr.snapshot;
        var isConf = !!st.confirmedRecord;
        emailPreviewHtml =
          '<section class="op-panel op-email" id="op-email-box">' +
            '<div class="op-head"><div><span class="badge badge-sample">' + T("Email preview only — no external email sent", "معاينة إيميل فقط — لم يُرسل أي إيميل خارجي") + '</span><h2>' + T("Step 2 · Pre-Payment Confirmation Email Preview", "الخطوة 2 · معاينة إيميل التأكيد قبل الدفع") + '</h2></div><span class="mono ltr op-ref">' + esc(pr.order_ref) + "</span></div>" +
            '<div class="op-email-visual">' +
              '<div class="op-email-photo"><img src="' + esc(P.url(snap.photo_url)) + '" alt="' + esc(P.pick(snap.part_name_en, snap.part_name_ar)) + '">' + P.codesBlock({ part_number: snap.part_number, serial_or_stamped_code: snap.serial_or_stamped_code, is_sample: true }, "codes-under-photo") + "</div>" +
              '<div class="op-email-diag">' + snippet + "</div>" +
            "</div>" +
            '<div class="op-meta-grid">' +
              '<div><span>' + T("Buyer VIN", "رقم شاصي المشتري") + '</span><b class="mono ltr">' + esc(snap.buyer_vin) + "</b></div>" +
              '<div><span>' + T("Part No.", "رقم القطعة") + '</span><b class="mono ltr">' + esc(snap.part_number) + "</b></div>" +
              '<div><span>' + T("Serial / stamped code", "الرقم التسلسلي / الكود المحفور") + '</span>' + (String(snap.serial_or_stamped_code || "").trim() ? '<b class="mono ltr">' + esc(snap.serial_or_stamped_code) + "</b>" : '<b class="faint">' + T("Not stamped / not provided by supplier", "غير محفور / لم يوفّره المورد") + "</b>") + "</div>" +
              '<div><span>' + T("Diagram zone", "منطقة المخطط") + '</span><b>' + T(snap.diagram_zone_en, snap.diagram_zone_ar) + "</b></div>" +
              '<div><span>' + T("Sample total", "الإجمالي التجريبي") + '</span><b class="ltr">' + P.money(snap.itemized_pricing_aed.total_sample) + "</b></div>" +
              '<div><span>' + T("Token expires (Dubai, UTC+4)", "انتهاء صلاحية الرمز (دبي، UTC+4)") + '</span><b class="ltr">' + esc(pr.expires_at_dubai) + "</b></div>" +
              '<div><span>' + T("Email copy SHA-256", "بصمة نسخة الإيميل SHA-256") + '</span><b class="mono ltr op-hash">' + esc(pr.email_copy_sha256.slice(0, 20)) + "…</b></div>" +
            "</div>" +
            '<pre class="op-copy">' + esc(P.lang() === "ar" ? pr.email_preview_ar : pr.email_preview_en) + "</pre>" +
            '<div class="op-actions">' +
              '<button type="button" class="btn btn-primary" id="btn-confirm-order"' + (isConf ? " disabled" : "") + ">" +
                (isConf ? T("Confirmed (single-use token recorded)", "تم التأكيد (حُفظ في سجل التدقيق)") : T("I confirm this order", "أؤكد هذا الطلب")) +
              "</button>" +
              '<button type="button" class="btn btn-ghost" id="btn-proceed-pay"' + (isConf ? "" : " disabled") + ">" +
                T("Proceed to payment (pre-launch gate)", "الانتقال للدفع (بوابة ما قبل الإطلاق)") +
              "</button>" +
            "</div>" +
            (!isConf ? '<p class="faint" style="margin:10px 0 0;font-size:13px">' + T("Proceed to payment stays blocked (server HTTP 403) until you click \"I confirm this order\".", "يبقى الانتقال للدفع محظوراً من جهة الخادم (HTTP 403) حتى تضغط «أؤكد هذا الطلب».") + "</p>" : "") +
          "</section>";
      }

      var auditHtml = "";
      if (st.confirmedRecord) {
        var rec = st.confirmedRecord;
        auditHtml =
          '<section class="op-panel op-ok" id="op-audit-box">' +
            '<h3>' + T("Confirmation recorded (audit log)", "تم تسجيل التأكيد (سجل التدقيق)") + "</h3>" +
            '<div class="op-meta-grid">' +
              '<div><span>' + T("Audit record ID", "رقم سجل التدقيق") + '</span><b class="mono ltr">' + esc(rec.record_id) + "</b></div>" +
              '<div><span>' + T("Confirmed at (Dubai, UTC+4)", "وقت التأكيد (دبي، UTC+4)") + '</span><b class="ltr">' + esc(rec.confirmed_at_dubai) + "</b></div>" +
              '<div><span>' + T("Token status", "حالة الرمز") + '</span><b class="mono ltr">' + esc(rec.token_status) + "</b></div>" +
              '<div><span>' + T("Part No. recorded", "رقم القطعة المسجّل") + '</span><b class="mono ltr">' + esc(rec.part_number) + "</b></div>" +
              '<div><span>' + T("Serial / stamped code recorded", "الرقم التسلسلي / الكود المحفور المسجّل") + '</span>' + (String(rec.serial_or_stamped_code || "").trim() ? '<b class="mono ltr">' + esc(rec.serial_or_stamped_code) + "</b>" : '<b class="faint">' + T("Not stamped / not provided by supplier", "غير محفور / لم يوفّره المورد") + "</b>") + "</div>" +
              '<div><span>' + T("Record SHA-256", "بصمة السجل SHA-256") + '</span><b class="mono ltr op-hash">' + esc(rec.record_sha256.slice(0, 24)) + "…</b></div>" +
            "</div>" +
          "</section>";
      }

      var gateHtml = "";
      if (st.gateResponse) {
        var g = st.gateResponse;
        gateHtml =
          '<section class="op-panel op-gate" id="op-gate-box">' +
            '<h3>' + T("Pre-Launch Payment Gate Response", "استجابة بوابة الدفع (قبل الإطلاق)") + "</h3>" +
            '<p style="margin:6px 0 10px">' + esc(P.lang() === "ar" ? g.message_ar : g.message_en) + "</p>" +
            '<div class="op-meta-grid">' +
              '<div><span>confirmation_verified</span><b class="mono ltr">' + String(g.confirmation_verified) + "</b></div>" +
              '<div><span>commerce_enabled</span><b class="mono ltr">' + String(g.commerce_enabled) + "</b></div>" +
              '<div><span>live_gate_signoff_g0_g6</span><b class="mono ltr">' + String(g.live_gate_signoff_g0_g6) + "</b></div>" +
              '<div><span>payment_allowed</span><b class="mono ltr">' + String(g.payment_allowed) + "</b></div>" +
            "</div>" +
          "</section>";
      }

      root.innerHTML =
        '<div class="notice notice-warn" style="margin-bottom:20px"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg><div><p><strong>' +
          T("Pre-launch dev prototype · commerce_enabled = false · Sample data — pre-launch.", "نسخة تطوير قبل الإطلاق · commerce_enabled = false · بيانات تجريبية للتوضيح فقط.") +
        "</strong> " + T("No real payment, card input, or external email is active.", "لا يوجد أي دفع حقيقي أو إدخال بطاقة أو إرسال إيميل خارجي.") + "</p></div></div>" +

        '<div class="op-grid">' +
          '<section class="op-panel">' +
            '<div class="op-head"><h2>' + T("Selected sample part", "القطعة التجريبية المختارة") + '</h2><a class="btn btn-ghost btn-sm" href="' + esc((st.section === "cars" ? P.url("part.html?id=" + encodeURIComponent(it.id)) : P.url((st.section === "heavy_equipment" ? "heavy-equipment.html?id=" : "tires.html?id=") + encodeURIComponent(it.id)))) + '">' + T("Back to part", "رجوع للقطعة") + "</a></div>" +
            '<div class="op-part-row">' +
              '<div class="op-thumb-col"><img class="op-thumb" src="' + esc(photo) + '" alt="' + esc(P.pick(it.name_en, it.name_ar)) + '">' + P.codesBlock(it, "codes-beside-photo") + "</div>" +
              '<div>' +
                '<div class="badges" style="margin-bottom:8px">' + P.condBadges(it, false) + P.sampleBadge(it) + P.channelBadge(st.channel) + "</div>" +
                '<h3 style="margin:0 0 6px">' + esc(P.pick(it.name_en, it.name_ar)) + "</h3>" +
                '<div class="faint" style="font-size:13.5px">' + T("Part No.", "رقم القطعة") + ' <span class="mono ltr">' + esc(it.part_number) + "</span> · " + P.partTypeLabel(it) + " · " + P.catName(it.category) + "</div>" +
                ((it.brand || it.country_of_origin) ? '<div class="faint" style="font-size:13px;margin-top:4px">' + (it.brand ? T("Brand: ", "العلامة: ") + "<b>" + esc(it.brand) + "</b>" : "") + (it.brand && it.country_of_origin ? " · " : "") + (it.country_of_origin ? T("Origin: ", "المنشأ: ") + esc(it.country_of_origin) : "") + "</div>" : "") +
                (isLocal && P.localDeliveryAttrsHtml ? P.localDeliveryAttrsHtml(it) : "") +
                (it.chassis_display ? '<div class="faint" style="font-size:13px;margin-top:4px">' + T("Donor chassis (masked)", "شاصي المركبة المصدر (مخفي)") + ': <span class="mono ltr">' + esc(it.chassis_display) + "</span></div>" : "") +
                '<div class="faint" style="font-size:13px;margin-top:4px">' + T("Supplier: ", "المورّد: ") + P.supplierPublicLabel(it) + "</div>" +
                '<div class="faint" style="font-size:12.5px;margin-top:6px">' + T("Counterfeit or fake-branded parts are strictly prohibited across all categories.", "يُمنع منعاً باتاً أي قطع مقلّدة أو بشعار مزيف في جميع الفئات.") + "</div>" +
              "</div>" +
            "</div>" +
            snippet +
          "</section>" +

          '<section class="op-panel">' +
            '<div class="channel-line" id="op-channel-line" data-channel="' + esc(st.channel) + '">' + T("Trade channel: ", "قناة البيع: ") + P.channelBadge(st.channel) + ' <small class="faint">' + T(P.CHANNEL_INFO[st.channel].desc_en, P.CHANNEL_INFO[st.channel].desc_ar) + "</small></div>" +
            '<h2>' + (st.channel === "local_uae" ? T("Step 1 · Vehicle VIN &amp; Local UAE Delivery", "الخطوة 1 · رقم الشاصي والتوصيل المحلي داخل الإمارات") : (st.channel === "import" ? T("Step 1 · Vehicle VIN, Import Shipping &amp; Import Customs Clearing", "الخطوة 1 · رقم الشاصي، شحن الاستيراد، والتخليص الجمركي للاستيراد") : T("Step 1 · Vehicle VIN, Shipping &amp; Optional Customs Clearing", "الخطوة 1 · رقم الشاصي، الشحن، وخيار التخليص الجمركي"))) + "</h2>" +
            '<form id="op-form" novalidate data-channel="' + esc(st.channel) + '">' +
              (st.section === "cars"
                ? '<div class="field"><label for="op-vin">' + T("Your vehicle Chassis No. (VIN)", "رقم شاصي سيارتك (VIN)") + '</label><input id="op-vin" class="mono ltr" type="text" maxlength="20" value="' + esc(st.vin) + '"></div>'
                : '<div class="field"><label for="op-vin">' + T("Machine serial / PIN or tire reference (optional)", "الرقم التسلسلي / PIN للمعدة أو مرجع الإطار (اختياري)") + '</label><input id="op-vin" class="mono ltr" type="text" maxlength="30" value="' + esc(st.vin) + '"></div>') +
              '<div class="field"><label for="op-email">' + T("Buyer email (demo preview only — no real email sent)", "بريد المشتري (للمعاينة فقط — لا يُرسل إيميل حقيقي)") + '</label><input id="op-email" class="ltr" type="email" value="' + esc(st.email) + '"></div>' +

              (isLocal ? (st.extra.length || used ? "" : '<div class="field" id="op-qty-box"><label for="op-qty">' + T("Quantity", "الكمية") + '</label><input id="op-qty" class="ltr" type="number" min="1" max="20" step="1" value="' + esc(st.qty) + '"></div>') :
              '<fieldset class="op-fieldset" id="op-shipping-box" data-channel="' + esc(st.channel) + '"><legend>' + (st.channel === "import" ? T("Import shipping option (sample)", "خيار شحن الاستيراد (تجريبي)") : T("Export shipping option (3 sample tiers)", "خيار شحن التصدير (3 خيارات تجريبية)")) + "</legend>" +
                SHIPPING.map(function (s) {
                  return '<label class="op-radio"><input type="radio" name="shipping" value="' + s.id + '"' + (st.shipping === s.id ? " checked" : "") + '><span><strong>' + T(s.en, s.ar) + '</strong> <small class="ltr faint">(' + P.money(s.aed) + " " + T("sample", "تجريبي") + ")</small></span></label>";
                }).join("") +
              "</fieldset>") +
              

              (st.channel === "local_uae"
                ? '<div class="field" id="op-emirate-box"><label for="op-emirate">' + T("Delivery emirate (7 emirates)", "إمارة التوصيل (الإمارات السبع)") + '</label><select id="op-emirate"><option value="">—</option>' +
                  P.EMIRATES.map(function (e) { return '<option value="' + e[0] + '"' + (st.emirate === e[0] ? " selected" : "") + ">" + esc(e[1] + " / " + e[2]) + "</option>"; }).join("") + "</select>" +
                  '<p class="faint" id="op-local-note" style="font-size:12.5px;margin-top:6px">' + T("Local UAE Delivery: delivery within the UAE only. No international shipping and no customs clearing options apply.", "التوصيل المحلي داخل الإمارات: توصيل داخل الإمارات فقط. لا تنطبق خيارات الشحن الدولي ولا التخليص الجمركي.") + "</p></div>" +
                  '<div id="op-ld-host">' + P.localShipmentsHtml(st.ld, { namePrefix: "shipping", firstId: "op-shipping-box", totalsId: "op-ld-totals" }) + "</div>"
                : '<fieldset class="op-fieldset" id="op-clearing-box" data-channel="' + esc(st.channel) + '"><legend>' + (st.channel === "import" ? T("UAE import customs clearing", "التخليص الجمركي للاستيراد في الإمارات") : T("Destination customs clearing (optional separate choice)", "التخليص الجمركي في الوجهة (خيار اختياري منفصل)")) + "</legend>" +
                  clrList(st.channel).map(function (c) {
                    return '<label class="op-radio"><input type="radio" name="clearing" value="' + c.id + '"' + (st.clearing === c.id ? " checked" : "") + '><span><strong>' + T(c.en, c.ar) + '</strong><small class="faint">' + T(c.note_en, c.note_ar) + "</small></span></label>";
                  }).join("") +
                  (needsConsent(st.channel, st.clearing)
                  ? '<label class="op-consent"><input type="checkbox" id="op-consent"' + (st.consent ? " checked" : "") + '><span>' + T("I explicitly consent to sharing the required shipment and consignee details with the clearing agent for customs clearance.", "أوافق صراحةً على مشاركة بيانات الشحنة والمستلم مع وكيل التخليص لإتمام إجراءات التخليص الجمركي.") + "</span></label>"
                  : "") +
              "</fieldset>") +

              (isLocal ? "" : '<div class="op-summary">' +
                '<div class="sum-row"><span>' + T("Part subtotal (sample)", "سعر القطعة (تجريبي)") + '</span><span class="ltr">' + P.money(it.price_aed) + "</span></div>" +
                '<div class="sum-row"><span>' + (isLocal ? T("Delivery (selected option)", "التوصيل (الخيار المحدد)") : T("Shipping estimate (sample)", "تقدير الشحن (تجريبي)")) + '</span><span class="ltr">' + (shipAmt === null ? T("Choose delivery emirate", "اختر إمارة التوصيل") : P.money(shipAmt)) + "</span></div>" +
                '<div class="sum-row"><span>' + T("Platform service fee", "رسوم خدمة المنصة") + '</span><span>' + T("Shown once ordering goes live", "تُعرض عند تفعيل الطلبات") + "</span></div>" +
                '<div class="sum-row total"><span>' + T("Part + shipping estimate (sample — no payment taken)", "تقدير القطعة والشحن (تجريبي — بدون دفع)") + '</span><span class="ltr">' + (totalEst === null ? "—" : P.money(totalEst)) + "</span></div>" +
              "</div>") +

              (st.err ? '<div class="notice notice-warn" id="op-err" style="margin:12px 0"><div><p>' + esc(st.err) + "</p></div></div>" : "") +

              (isLocal && st.extra.length ? '<p class="faint" id="op-multi-note" style="font-size:12.5px;margin-top:12px">' + T("Multi-item shipment view (sample): the confirmation email preview step covers one listing at a time.", "عرض شحنة متعددة القطع (تجريبي): خطوة معاينة إيميل التأكيد تشمل عرضاً واحداً في كل مرة.") + "</p>" : "") +
              '<button type="submit" class="btn btn-primary" id="btn-prepare"' + (isLocal && st.extra.length ? " disabled" : "") + ' style="width:100%;margin-top:12px">' + T("Generate confirmation email preview", "إنشاء معاينة إيميل التأكيد") + "</button>" +
            "</form>" +
          "</section>" +
        "</div>" +
        emailPreviewHtml + auditHtml + gateHtml;

      $("#op-vin").addEventListener("input", function () { st.vin = this.value; });
      function ldItems() {
        var base = { part_id: st.item.id, quantity: st.item.condition === "used" ? 1 : st.qty };
        return [base].concat(st.extra);
      }
      function ldFetch() {
        var seq = ++st.ld.seq;
        if (!st.emirate) { st.ld.loading = false; st.ld.quote = null; render(); return; }
        st.ld.loading = true; render();
        P.localShipmentsQuote(ldItems(), st.emirate, st.ld.selections).then(function (res) {
          if (seq !== st.ld.seq) return;
          st.ld.loading = false; st.ld.quote = res;
          st.shipping = P.localFirstShipmentOption(st.ld);
          render();
        }).catch(function () {
          if (seq !== st.ld.seq) return;
          st.ld.loading = false; st.ld.quote = { status: 0, data: { error_en: "This feature is not active before launch.", error_ar: "هذه الميزة غير مفعّلة قبل الإطلاق." } };
          render();
        });
      }
      var emSel = $("#op-emirate");
      if (emSel) emSel.addEventListener("change", function () {
        st.emirate = this.value; st.prepared = null; st.confirmedRecord = null; st.gateResponse = null;
        st.ld.emirate = st.emirate; st.ld.selections = {};
        ldFetch();
      });
      var qtyIn = $("#op-qty");
      if (qtyIn) qtyIn.addEventListener("change", function () {
        var n = parseInt(this.value, 10);
        st.qty = (n >= 1 && n <= 20) ? n : 1;
        st.prepared = null; st.confirmedRecord = null; st.gateResponse = null;
        st.ld.selections = {};
        ldFetch();
      });
      root.querySelectorAll('#op-ld-host input[type="radio"]').forEach(function (r) {
        r.addEventListener("change", function () {
          var no = this.name.indexOf("-") >= 0 ? this.name.split("-").pop() : "1";
          st.ld.selections[no] = this.value;
          st.prepared = null; st.confirmedRecord = null; st.gateResponse = null;
          ldFetch();
        });
      });
      $("#op-email").addEventListener("input", function () { st.email = this.value; });
      root.querySelectorAll('input[name="shipping"]').forEach(function (r) { /* export/import only */
        r.addEventListener("change", function () { st.shipping = this.value; st.prepared = null; st.confirmedRecord = null; st.gateResponse = null; render(); });
      });
      root.querySelectorAll('input[name="clearing"]').forEach(function (r) {
        r.addEventListener("change", function () { st.clearing = this.value; if (!needsConsent(st.channel, st.clearing)) st.consent = false; st.prepared = null; st.confirmedRecord = null; st.gateResponse = null; render(); });
      });
      var cbx = $("#op-consent");
      if (cbx) cbx.addEventListener("change", function () { st.consent = this.checked; });

      $("#op-form").addEventListener("submit", function (e) {
        e.preventDefault();
        st.err = "";
        if (st.channel === "local_uae" && st.emirate && !st.shipping) {
          st.err = P.lang() === "ar" ? "لا يوجد خيار توصيل محدد لهذا المسار." : "No delivery option is selected for this route.";
          render();
          return;
        }
        if (st.channel === "local_uae" && !st.emirate) {
          st.err = P.lang() === "ar" ? "اختر إمارة التوصيل (من الإمارات السبع)." : "Choose the delivery emirate (one of the 7 emirates).";
          render();
          return;
        }
        if (needsConsent(st.channel, st.clearing) && !st.consent) {
          st.err = P.lang() === "ar"
            ? "يجب تأكيد الموافقة الصريحة على مشاركة بيانات الشحنة والمستلم مع وكيل التخليص."
            : "Please check the explicit data-sharing consent box before requesting the corridor clearing partner.";
          render();
          return;
        }
        fetch("/api/dev-confirm/prepare", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            part_id: st.item.id,
            buyer_vin: st.vin,
            buyer_email: st.email,
            trade_channel: st.channel,
            shipping_tier: st.shipping,
            quantity: st.channel === "local_uae" ? (st.item.condition === "used" ? 1 : st.qty) : undefined,
            clearing_choice: st.clearing,
            delivery_emirate: st.channel === "local_uae" ? st.emirate : "",
            clearing_data_consent: st.consent,
            diagram_zone: st.item.category
          })
        }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
          .then(function (res) {
            if (!res.ok) {
              st.err = (P.lang() === "ar" ? (res.data.error_ar || res.data.error) : (res.data.error_en || res.data.error)) || "Request failed";
              st.prepared = null;
            } else {
              st.prepared = res.data;
              st.confirmedRecord = null;
              st.gateResponse = null;
            }
            render();
          }).catch(function () {
            st.err = P.lang() === "ar" ? "هذه الميزة غير مفعّلة قبل الإطلاق." : "This feature is not active before launch.";
            render();
          });
      });

      var btnConf = $("#btn-confirm-order");
      if (btnConf && st.prepared && !st.confirmedRecord) {
        btnConf.addEventListener("click", function () {
          st.err = "";
          fetch("/api/dev-confirm/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: st.prepared.token, trade_channel: st.channel })
          }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
            .then(function (res) {
              if (!res.ok) st.err = (P.lang() === "ar" ? res.data.error_ar : res.data.error) || "Confirmation failed";
              else st.confirmedRecord = res.data.audit_record;
              render();
            });
        });
      }

      var btnPay = $("#btn-proceed-pay");
      if (btnPay && st.prepared && st.confirmedRecord) {
        btnPay.addEventListener("click", function () {
          st.err = "";
          fetch("/api/dev-confirm/proceed-payment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ order_ref: st.prepared.order_ref, snapshot_sha256: st.prepared.snapshot_sha256, trade_channel: st.channel })
          }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
            .then(function (res) {
              if (!res.ok) st.err = (P.lang() === "ar" ? res.data.error_ar : res.data.error_en) || res.data.error;
              else st.gateResponse = res.data;
              render();
            });
        });
      }
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
