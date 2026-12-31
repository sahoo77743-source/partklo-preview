/* Page renderers. DEVELOPMENT ONLY. */
(function () {
  "use strict";
  var P = window.Partklo, T = P.T, esc = P.esc;
  var pages = {};
  function $(s, r) { return (r || document).querySelector(s); }
  function rerenderOnLang(fn) { document.addEventListener("partklo:lang", fn); }

  function updateVinUi(inputEl, olderEl, countEl, clearEl, previewEl, msgEl) {
    var v = P.normVin(inputEl ? inputEl.value : "");
    var older = !!(olderEl && olderEl.checked);
    if (clearEl) clearEl.hidden = !v;
    if (countEl) {
      countEl.textContent = older ? (v.length + "/6–20") : (v.length + "/17");
      countEl.className = "vin-counter";
      if (v) {
        var check = P.validateVin(v, older);
        if (check.ok) countEl.classList.add("ok");
        else if ((!older && (v.length >= 17 || /[IOQ]/.test(v))) || (older && v.length > 20)) countEl.classList.add("err");
      }
    }
    if (previewEl) {
      if (!v) {
        previewEl.innerHTML = "";
      } else if (older) {
        var oc = P.validateVin(v, true);
        previewEl.innerHTML = oc.ok
          ? '<span class="vin-preview-pill">' + T("Older chassis format ready", "صيغة شاصي مركبة قديمة جاهزة") + "</span>"
          : "";
      } else {
        var mk = v.length >= 3 ? P.wmiMake(v) : null;
        var ys = v.length >= 10 ? P.vinYears(v) : [];
        if (mk || ys.length) {
          var parts = [];
          if (mk) parts.push(esc(mk));
          if (ys.length) parts.push(esc(ys.join(" / ")));
          previewEl.innerHTML = '<span class="vin-preview-pill">' + T("Detected: ", "تم التعرّف: ") + '<span class="ltr">' + parts.join(" · ") + "</span></span>";
        } else {
          previewEl.innerHTML = "";
        }
      }
    }
    if (msgEl && !v) msgEl.innerHTML = "";
  }

  pages.home = function () {
    P.catalog().then(function (allItems) {
      var host = $("#channel-switcher");
      function homeCounts(cb) {
        Promise.all([P.catalog(), P.heavyCatalog ? P.heavyCatalog() : Promise.resolve([]), P.tireCatalog ? P.tireCatalog() : Promise.resolve([])]).then(function (r) {
          cb(P.channelCounts([].concat(r[0], r[1], r[2])));
        });
      }
      function drawSwitcher() { homeCounts(function (c) { P.renderChannelSwitcher(host, { mode: "buttons", counts: c }); }); }
      drawSwitcher(); rerenderOnLang(drawSwitcher);
      var el = $("#featured");
      function drawFeatured() {
        if (!el) return;
        var items = P.channel ? allItems.filter(function (i) { return P.inChannel(i, P.channel); }) : [];
        var pick = items.filter(function (i) { return i.condition === "used"; }).slice(0, 2).concat(items.filter(function (i) { return i.condition === "new"; }).slice(0, 2));
        el.setAttribute("data-channel", P.channel || "");
        el.innerHTML = (P.channel ? '<div class="channel-line">' + P.channelBadge() + "</div>" : "") + (pick.length ? pick.map(P.card).join("") : '<div class="empty">' + T("No sample listings in this channel.", "لا توجد قطع تجريبية في هذه القناة.") + "</div>");
        P.tagChannelLinks(el);
      }
      drawFeatured(); rerenderOnLang(drawFeatured);

      /* Enhanced vehicle + VIN search on home */
      var vf = $("#vehicle-search");
      if (vf) {
        var selMake = $("#v-make"), selModel = $("#v-model"), selYear = $("#v-year");
        var vinEl = $("#v-vin"), olderEl = $("#v-vin-older"), cntEl = $("#v-vin-count"), clrEl = $("#v-vin-clear"), prevEl = $("#v-vin-preview"), msgEl = $("#v-vin-msg"), matchEl = $("#v-match-count");

        function activeItems() {
          return P.channel ? allItems.filter(function (i) { return P.inChannel(i, P.channel); }) : allItems;
        }
        function updateMatchCount() {
          if (!matchEl) return;
          var items = activeItems();
          var mk = selMake.value, md = selModel.value, yr = selYear.value ? +selYear.value : 0;
          var cnt = items.filter(function (i) {
            if (mk && i.make !== mk) return false;
            if (md && i.model !== md) return false;
            if (yr && !(i.year_from && yr >= i.year_from && yr <= (i.year_to || i.year_from))) return false;
            return true;
          }).length;
          matchEl.innerHTML = T(cnt + " matching part(s) in active channel", cnt + " قطعة مطابقة في القسم المختار");
        }
        function fillCascading() {
          var items = activeItems();
          var opts = P.vehicleOptions(items);
          P.fillSelect(selMake, opts.makes);
          P.fillSelect(selModel, opts.models(selMake.value));
          P.fillSelect(selYear, opts.yearsFor(selMake.value, selModel.value));
          updateMatchCount();
        }
        fillCascading();
        selMake.addEventListener("change", function () {
          var opts = P.vehicleOptions(activeItems());
          P.fillSelect(selModel, opts.models(selMake.value));
          P.fillSelect(selYear, opts.yearsFor(selMake.value, selModel.value));
          updateMatchCount();
        });
        selModel.addEventListener("change", function () {
          var opts = P.vehicleOptions(activeItems());
          P.fillSelect(selYear, opts.yearsFor(selMake.value, selModel.value));
          updateMatchCount();
        });
        selYear.addEventListener("change", updateMatchCount);

        function drawHomeChassis() {
          var box = $("#home-chassis-results");
          if (!box || !P.chassisLookup) return;
          var v = P.normVin(vinEl.value), older = !!(olderEl && olderEl.checked);
          var r;
          if (v && older && v.length >= 6) r = P.chassisLookup(allItems, v, true);
          else if (v && (v.length >= 17 || /[^A-HJ-NPR-Z0-9]/.test(v))) r = P.chassisLookup(allItems, v, false);
          else if (v && v.length >= 11 && !older) {
            r = { state: "partial", items: allItems.filter(function (i) {
              return P.channel && P.inChannel(i, P.channel) && P.chassisPrefixMatch(i, v);
            }) };
          }
          if (!r) {
            box.hidden = true; box.innerHTML = ""; vf.classList.remove("has-chassis-results"); return;
          }
          var h;
          if (r.state === "invalid") {
            h = '<div class="notice notice-warn"><div><p class="err-text">' + T(r.error.en, r.error.ar) + "</p></div></div>";
          } else if (r.state === "unknown") {
            h = P.chassisUnknown(v, older);
          } else if (!r.items.length) {
            h = '<div class="chassis-summary">' + P.chassisMaskedHtml(v) + "<p>" +
              (r.state === "partial" ? T("Enter the full chassis number to see all matching parts.", "أدخل رقم الشاصي كاملاً لعرض كل القطع المطابقة.") :
              T("No listings match this chassis number in the current channel.", "لا توجد قطع تطابق رقم الشاصي هذا في القسم الحالي.")) + "</p></div>";
          } else {
            h = '<div class="chassis-summary">' + P.chassisMaskedHtml(v) + "<p>" + P.channelBadge() + " " +
              T(r.items.length + " listing(s) — sample data", r.items.length + " قطعة — بيانات تجريبية") + "</p>" + P.chassisDisclaimer() + "</div>" +
              '<div class="cards">' + r.items.map(function (it) {
                return P.card(it).replace('<div class="meta">', '<div class="chassis-condition">' + P.chassisCondition(it) + '</div><div class="meta">');
              }).join("") + "</div>";
          }
          box.innerHTML = '<h2>' + T("Chassis search results", "نتائج البحث بالشاصي") + "</h2>" + h;
          box.hidden = false;
          vf.classList.toggle("has-chassis-results", !!r.items.length);
        }
        function refreshHomeVin() {
          var raw = P.normVin(vinEl.value);
          if (raw.indexOf("-") >= 0 && olderEl && !olderEl.checked) olderEl.checked = true;
          updateVinUi(vinEl, olderEl, cntEl, clrEl, prevEl, msgEl);
          drawHomeChassis();
        }
        vinEl.addEventListener("input", refreshHomeVin);
        if (olderEl) olderEl.addEventListener("change", refreshHomeVin);
        if (clrEl) clrEl.addEventListener("click", function () { vinEl.value = ""; msgEl.innerHTML = ""; refreshHomeVin(); vinEl.focus(); });
        var resetBtn = $("#v-reset");
        if (resetBtn) resetBtn.addEventListener("click", function () {
          selMake.value = ""; selModel.value = ""; selYear.value = "";
          vinEl.value = ""; if (olderEl) olderEl.checked = false;
          msgEl.innerHTML = "";
          fillCascading(); refreshHomeVin();
        });
        vf.querySelectorAll("[data-sample-vin]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            vinEl.value = btn.dataset.sampleVin || "";
            if (olderEl) olderEl.checked = btn.dataset.sampleOlder === "1";
            msgEl.innerHTML = "";
            refreshHomeVin();
          });
        });
        vf.addEventListener("submit", function (e) {
          e.preventDefault();
          var vin = P.normVin(vinEl.value);
          var older = !!(olderEl && olderEl.checked);
          msgEl.innerHTML = "";
          if (vin) {
            var r = P.validateVin(vin, older);
            if (!r.ok) { msgEl.innerHTML = '<span class="err-text">' + T(r.en, r.ar) + "</span>"; return; }
          }
          var chassisTab = $("#mode-chassis") && $("#mode-chassis").getAttribute("aria-selected") === "true";
          var p = new URLSearchParams();
          if (vin && chassisTab) {
            location.href = P.withChannel(P.url("catalog.html#vin=" + encodeURIComponent(vin) + (older ? "&older=1" : "")));
            return;
          }
          if (selMake.value) p.set("make", selMake.value);
          if (selModel.value) p.set("model", selModel.value);
          if (selYear.value) p.set("year", selYear.value);
          var hash = vin ? ("#vin=" + encodeURIComponent(vin) + (older ? "&older=1" : "")) : "";
          /* The chassis number goes in the URL fragment (#), which browsers do not send to the server. */
          location.href = P.withChannel(P.url("catalog.html" + (p.toString() ? "?" + p.toString() : "") + hash));
        });
        rerenderOnLang(function () { updateMatchCount(); refreshHomeVin(); });
        document.addEventListener("partklo:channel", function () { fillCascading(); drawHomeChassis(); });
      }

      document.addEventListener("partklo:channel", function () { drawSwitcher(); drawFeatured(); P.tagChannelLinks(); });
    });
    var cats = $("#cats");
    if (cats) cats.innerHTML = P.CATS.slice(0, 8).map(function (c) {
      return '<a class="cat-tile" href="' + P.url("catalog.html?category=" + c[0]) + '"><span class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg></span>' + T(c[1], c[2]) + "</a>";
    }).join("");
    var f = $("#hero-search");
    if (f) f.addEventListener("submit", function (e) { e.preventDefault(); location.href = P.withChannel(P.url("catalog.html?q=" + encodeURIComponent($("#hero-q").value.trim()))); });
  };

  pages.catalog = function () {
    var qs = new URLSearchParams(location.search);
    var hs = new URLSearchParams((location.hash || "").replace(/^#/, ""));
    var st = { q: qs.get("q") || "", category: qs.get("category") || "", make: qs.get("make") || "", model: qs.get("model") || "", year: qs.get("year") || "",
      partType: qs.get("part_type") || "", condition: qs.get("condition") || "", grade: "", brand: qs.get("brand") || "", sort: qs.get("sort") || "default",
      vin: hs.get("vin") || qs.get("vin") || "", older: hs.get("older") === "1", vinHash: "" };
    var vinInfo = { state: "", make: "", years: [], listed: false };
    var vinEl = $("#f-vin"), olderEl = $("#f-vin-older"), cntEl = $("#f-vin-count"), clrEl = $("#f-vin-clear"), prevEl = $("#f-vin-preview"), sortEl = $("#f-sort");
    $("#f-q").value = st.q; vinEl.value = st.vin; $("#f-cond").value = st.condition;
    if ($("#f-part-type")) $("#f-part-type").value = st.partType;
    if (olderEl) olderEl.checked = st.older || (st.vin.indexOf("-") >= 0);
    if (sortEl) sortEl.value = st.sort;
    P.catalog().then(function (allItems) {
      if (P.catalogError) {
        $("#results").innerHTML = '<div class="empty" role="alert">' + T("The catalog could not be loaded.", "تعذّر تحميل الكتالوج.") +
          ' <button type="button" class="btn btn-ghost btn-sm" id="retry-catalog">' + T("Try again", "إعادة المحاولة") + "</button></div>";
        var rb = $("#retry-catalog"); if (rb) rb.addEventListener("click", function () { location.reload(); });
        return;
      }
      var items = P.channel ? allItems.filter(function (i) { return P.inChannel(i, P.channel); }) : [];
      P.renderChannelSwitcher($("#channel-switcher"), { counts: P.channelCounts(allItems) });
      var opts = P.vehicleOptions(items);
      var brands = Array.from(new Set(items.map(function (i) { return i.brand; }).filter(Boolean))).sort();
      if ($("#f-brand")) { P.fillSelect($("#f-brand"), brands); if (st.brand && brands.indexOf(st.brand) >= 0) $("#f-brand").value = st.brand; else st.brand = ""; }
      P.fillSelect($("#f-make"), opts.makes);
      if (st.make && opts.makes.indexOf(st.make) < 0) st.make = "";
      $("#f-make").value = st.make;
      function fillModelsAndYears() {
        P.fillSelect($("#f-model"), opts.models(st.make));
        if (st.model && opts.models(st.make).indexOf(st.model) < 0) st.model = "";
        $("#f-model").value = st.model;
        var ys = opts.yearsFor(st.make, st.model);
        P.fillSelect($("#f-year"), ys.length ? ys : opts.years);
        if (st.year && (ys.length ? ys : opts.years).map(String).indexOf(String(st.year)) < 0) {
          $("#f-year").insertAdjacentHTML("beforeend", '<option value="' + esc(st.year) + '">' + esc(st.year) + "</option>");
        }
        $("#f-year").value = st.year;
      }
      fillModelsAndYears();
      function chips() {
        $("#chips").innerHTML = '<button class="chip" data-cat="" aria-pressed="' + (!st.category) + '">' + T("All", "الكل") + "</button>" +
          P.CATS.map(function (c) { return '<button class="chip" data-cat="' + c[0] + '" aria-pressed="' + (st.category === c[0]) + '">' + T(c[1], c[2]) + "</button>"; }).join("");
      }
      function yearOk(i, y) { return !!(i.year_from && y >= i.year_from && y <= (i.year_to || i.year_from)); }
      function listedMatch(i, v) {
        // PW-18: public data carries no chassis hash; match the visible prefix (first 11 characters).
        return P.chassisPrefixMatch(i, v);
      }
      function match(i) {
        var q = st.q.replace(/\s+/g, "").toUpperCase();
        if (q && i.part_number.replace(/\s+/g, "").toUpperCase().indexOf(q) < 0 &&
            (i.name_en + " " + i.name_ar).toUpperCase().indexOf(st.q.trim().toUpperCase()) < 0) return false;
        if (st.category && i.category !== st.category) return false;
        if (st.make && i.make !== st.make) return false;
        if (st.model && i.model !== st.model) return false;
        if (st.year && !yearOk(i, +st.year)) return false;
        if (st.partType && P.strictType(i) !== st.partType) return false;
        if (st.condition && i.condition !== st.condition) return false;
        if (st.grade && i.grade !== st.grade) return false;
        if (st.brand && i.brand !== st.brand) return false;
        if (st.vin) {
          var v = P.normVin(st.vin);
          if (vinInfo.state === "unknown" || vinInfo.state === "invalid") return false;
          if (st.older || vinInfo.listed || v.length !== 17) {
            if (!listedMatch(i, v)) return false;
          } else if (vinInfo.state === "decoded") {
            if (!P.makeMatches(vinInfo.make, i.make)) return false;
            if (!vinInfo.years.some(function (y) { return yearOk(i, y); })) return false;
          }
        }
        return true;
      }
      function sortResults(list) {
        var out = list.slice();
        if (st.sort === "price_asc") out.sort(function (a, b) { return (+a.price_aed || 0) - (+b.price_aed || 0); });
        else if (st.sort === "price_desc") out.sort(function (a, b) { return (+b.price_aed || 0) - (+a.price_aed || 0); });
        else if (st.sort === "type_asc") {
          var ord = { A: 1, B: 2, C: 3 };
          out.sort(function (a, b) { return (ord[P.strictType(a)] || 9) - (ord[P.strictType(b)] || 9); });
        }
        return out;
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
          box.innerHTML = P.chassisUnknown(st.vin, st.older);
          return;
        } else box.innerHTML = "";
        if (st.vin && vinInfo.state !== "invalid") {
          var count = items.filter(match).length;
          box.innerHTML = '<div class="chassis-summary">' + P.chassisMaskedHtml(st.vin) + box.innerHTML +
            (count ? P.chassisDisclaimer() : "<p>" + T("No listings match this chassis number and the selected filters in the current channel.", "لا توجد قطع تطابق رقم الشاصي والفلاتر المختارة في القسم الحالي.") + "</p>") + "</div>";
        }
      }
      var vdInst = null;
      var vdOpen = true;
      var vdZoneActive = false;
      function syncVinHash() {
        try {
          var current = new URLSearchParams(location.search);
          if (current.has("vin")) {
            current.delete("vin");
            var cleanSearch = current.toString();
            history.replaceState(null, "", location.pathname + (cleanSearch ? "?" + cleanSearch : "") + location.hash);
          }
          var v = P.normVin(st.vin);
          var nextHash = v ? ("#vin=" + encodeURIComponent(v) + (st.older ? "&older=1" : "")) : "";
          if (location.hash !== nextHash) history.replaceState(null, "", location.pathname + location.search + nextHash);
        } catch (e) {}
      }
      function getCategoryCounts() {
        var counts = {};
        var savedCat = st.category;
        st.category = "";
        items.filter(match).forEach(function (i) { counts[i.category] = (counts[i.category] || 0) + 1; });
        st.category = savedCat;
        return counts;
      }
      function getVehicleContextLabel() {
        var parts = [];
        if (st.vin) parts.push("VIN: " + P.maskChassis(st.vin));
        var veh = [st.make, st.model, st.year].filter(Boolean).join(" ");
        if (veh) parts.push(veh);
        return parts.join(" · ");
      }
      function mountDiagram() {
        var panel = $("#vd-panel");
        var toggle = $("#vd-toggle");
        if (!panel || !window.PartkloDiagram) return;
        panel.hidden = !vdOpen;
        if (toggle) toggle.setAttribute("aria-expanded", String(vdOpen));
        if (!vdInst) {
          vdInst = window.PartkloDiagram.mount(panel, {
            initialZone: st.category ? window.PartkloDiagram.byCategory(st.category).id : "",
            getCategoryCounts: getCategoryCounts,
            getVinLabel: getVehicleContextLabel,
            onSelect: function (zone) {
              vdZoneActive = !!zone;
              st.category = zone ? zone.cat : "";
              draw();
            }
          });
        } else {
          vdInst.setCategory(st.category);
        }
      }
      var vdToggleBtn = $("#vd-toggle");
      if (vdToggleBtn) {
        vdToggleBtn.addEventListener("click", function () {
          vdOpen = !vdOpen;
          mountDiagram();
        });
      }
      function cardWithZoneNotice(it, vHash) {
        var c = P.card(it);
        if (vHash) c = c.replace('<div class="meta">', '<div class="chassis-condition">' + P.chassisCondition(it) + '</div><div class="meta">');
        if (vdZoneActive) {
          var verified = !!(it.part_fitment && it.part_fitment.verified === true && st.q && it.part_number.replace(/\s+/g, "").toUpperCase() === st.q.replace(/\s+/g, "").toUpperCase());
          var badge = verified
            ? '<span class="badge badge-new">' + T("Part number match — confirm compatibility", "رقم القطعة مطابق — تأكد من التوافق") + "</span>"
            : '<span class="badge badge-suggest">' + T("Suggestion — confirm compatibility", "اقتراح للتأكد من التوافق") + "</span>";
          c = c.replace('<div class="card-body"><div class="badges">', '<div class="card-body"><div class="badges">' + badge);
        }
        return c;
      }
      function draw() {
        chips();
        syncVinHash();
        mountDiagram();
        var res = sortResults(items.filter(match));
        $("#count").innerHTML = P.channelBadge() + " " + T(res.length + " listing(s) — sample data", res.length + " قطعة — بيانات تجريبية") +
          (vdZoneActive ? ' · <span class="faint">' + T("Zone results are suggestions — confirm compatibility by part number", "نتائج المنطقة هي اقتراحات — تأكد من التوافق برقم القطعة") + "</span>" : "");
        var vHash = P.normVin(st.vin) ? ("#vin=" + encodeURIComponent(P.normVin(st.vin)) + (st.older ? "&older=1" : "")) : "";
        $("#results").innerHTML = res.length ? res.map(function (it) { return cardWithZoneNotice(it, vHash); }).join("") : '<div class="empty">' + T("No listings match these filters.", "لا توجد قطع تطابق هذه الفلاتر.") + "</div>";
        $("#page-title").innerHTML = st.condition === "used" ? T("Used parts", "قطع مستعملة") : T("Catalog", "الكتالوج");
        vinNote();
        var main = $("#catalog-main");
        if (main) main.classList.toggle("chassis-active", !!st.vin);
        updateVinUi(vinEl, olderEl, cntEl, clrEl, prevEl, null);
      }
      function clearDecoded() {
        if (vinInfo.state === "decoded") {
          if (st.make === vinInfo.make) { st.make = ""; $("#f-make").value = ""; st.model = ""; fillModelsAndYears(); }
          if (vinInfo.years.map(String).indexOf(String(st.year)) >= 0) { st.year = ""; $("#f-year").value = ""; }
        }
        vinInfo = { state: "", make: "", years: [], listed: false };
      }
      function applyDecoded() {
        var v = P.normVin(st.vin);
        var mk = P.wmiMake(v), ys = P.vinYears(v);
        if (!mk || !ys.length) { vinInfo = { state: "unknown", make: "", years: [], listed: false }; draw(); return; }
        vinInfo = { state: "decoded", make: mk, years: ys, listed: false };
        if (opts.makes.indexOf(mk) >= 0) { st.make = mk; $("#f-make").value = mk; st.model = ""; fillModelsAndYears(); }
        if (ys.length === 1) {
          if (opts.years.indexOf(ys[0]) < 0 && !$("#f-year").querySelector('option[value="' + ys[0] + '"]')) $("#f-year").insertAdjacentHTML("beforeend", '<option value="' + ys[0] + '">' + ys[0] + "</option>");
          st.year = String(ys[0]); $("#f-year").value = st.year;
        }
        draw();
      }
      function vinCheck() {
        var v = P.normVin(vinEl.value), msg = $("#vin-msg");
        if (v.indexOf("-") >= 0 && olderEl && !olderEl.checked) olderEl.checked = true;
        st.older = !!(olderEl && olderEl.checked);
        clearDecoded();
        st.vin = v; st.vinHash = "";
        updateVinUi(vinEl, olderEl, cntEl, clrEl, prevEl, msg);
        if (!v) { msg.innerHTML = ""; draw(); return; }
        if (st.older) {
          var ro = P.validateVin(v, true);
          if (!ro.ok) { msg.innerHTML = '<span class="err-text">' + T(ro.en, ro.ar) + "</span>"; vinInfo.state = "invalid"; draw(); return; }
          msg.innerHTML = '<span class="faint">' + T("Matching older-vehicle chassis number against listed parts.", "تتم مطابقة رقم شاصي المركبة القديمة مع القطع المعروضة.") + "</span>";
          vinInfo.listed = items.some(function (i) { return listedMatch(i, v); });
          vinInfo.state = vinInfo.listed ? "listed" : "unknown";
          draw();
          return;
        }
        if (v.length === 17) {
          var r = P.validateVin(v, false);
          if (!r.ok) { msg.innerHTML = '<span class="err-text">' + T(r.en, r.ar) + "</span>"; vinInfo.state = "invalid"; draw(); return; }
          msg.innerHTML = "";
          vinInfo.listed = items.some(function (i) { return listedMatch(i, v); });
          if (vinInfo.listed) { vinInfo.state = "listed"; draw(); } else applyDecoded();
          return;
        }
        if (v.length > 17) msg.innerHTML = '<span class="err-text">' + T("Chassis number (VIN) must be exactly 17 characters", "رقم الشاصي يجب أن يكون 17 خانة بالضبط") + "</span>";
        else if (/[^A-Z0-9-]/.test(v)) msg.innerHTML = '<span class="err-text">' + T("Use letters and digits only", "استخدم حروفاً وأرقاماً فقط") + "</span>";
        else msg.innerHTML = '<span class="faint">' + T("Partial chassis numbers match the visible part of listed chassis numbers.", "الرقم الجزئي يطابق الجزء الظاهر من أرقام الشاصي المعروضة.") + "</span>";
        if (v.length > 17 || /[^A-Z0-9]/.test(v)) vinInfo.state = "invalid";
        draw();
      }
      if (clrEl) clrEl.addEventListener("click", function () { vinEl.value = ""; vinCheck(); vinEl.focus(); });
      if (olderEl) olderEl.addEventListener("change", vinCheck);
      document.querySelectorAll("[data-sample-vin]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          vinEl.value = btn.dataset.sampleVin || "";
          if (olderEl) olderEl.checked = btn.dataset.sampleOlder === "1";
          vinCheck();
        });
      });
      if (sortEl) sortEl.addEventListener("change", function () { st.sort = sortEl.value; draw(); });
      $("#filters").addEventListener("input", function (e) {
        var t = e.target;
        if (t.id === "f-q") st.q = t.value;
        if (t.id === "f-make") { st.make = t.value; st.model = ""; fillModelsAndYears(); }
        if (t.id === "f-model") { st.model = t.value; fillModelsAndYears(); }
        if (t.id === "f-year") st.year = t.value;
        if (t.id === "f-part-type") st.partType = t.value;
        if (t.id === "f-cond") st.condition = t.value;
        if (t.id === "f-grade") st.grade = t.value;
        if (t.id === "f-brand") st.brand = t.value;
        if (t.id === "f-vin") return vinCheck();
        draw();
      });
      var chassisPanel = $("#catalog-chassis");
      if (chassisPanel) chassisPanel.addEventListener("input", function (e) {
        if (e.target.id === "f-vin") vinCheck();
      });
      $("#filters").addEventListener("change", function (e) {
        var t = e.target;
        if (t.tagName === "SELECT") {
          if (t.id === "f-make") { st.make = t.value; st.model = ""; fillModelsAndYears(); if (t.value) vdOpen = true; }
          if (t.id === "f-model") { st.model = t.value; fillModelsAndYears(); if (t.value) vdOpen = true; }
          if (t.id === "f-year") { st.year = t.value; if (t.value) vdOpen = true; }
          if (t.id === "f-part-type") st.partType = t.value;
          if (t.id === "f-cond") st.condition = t.value;
          if (t.id === "f-grade") st.grade = t.value;
          if (t.id === "f-brand") st.brand = t.value;
          draw();
        }
      });
      $("#filters").addEventListener("submit", function (e) { e.preventDefault(); });
      $("#reset").addEventListener("click", function () {
        vdZoneActive = false;
        st = { q: "", category: "", make: "", model: "", year: "", partType: "", condition: "", grade: "", brand: "", sort: "default", vin: "", older: false, vinHash: "" };
        vinInfo = { state: "", make: "", years: [], listed: false };
        HTMLFormElement.prototype.reset.call($("#filters"));
        if (sortEl) sortEl.value = "default";
        fillModelsAndYears();
        $("#vin-msg").innerHTML = "";
        draw();
      });
      $("#chips").addEventListener("click", function (e) { var c = e.target.closest("[data-cat]"); if (!c) return; st.category = c.dataset.cat; vdZoneActive = false; draw(); });
      rerenderOnLang(draw);
      if (st.vin) vinCheck(); else draw();
    });
  };

  pages.part = function () {
    var id = new URLSearchParams(location.search).get("id");
    P.catalog().then(function (items) {
      var it = items.filter(function (i) { return i.id === id; })[0] || (id ? null : items[0]);
      var root = $("#part");
      if (!it) { root.innerHTML = '<div class="empty">' + T("Listing not found.", "القطعة غير موجودة.") + "</div>"; return; }
      /* Item 18: a listing is shown only inside a channel it is eligible for. */
      if (!P.inChannel(it, P.channel)) { root.innerHTML = P.channelBlockHtml(it, P.channel, "catalog.html"); return; }
      var cur = 0, qty = 1;

      function getAlternatives() {
        var active = P.channel;
        return items.filter(function (x) { return x.id !== it.id && P.inChannel(x, active); }).map(function (x) {
          var score = 0;
          if (x.category === it.category) score += 2;
          if (x.make && x.make === it.make) score += 1;
          if (x.make === it.make && x.model && x.model === it.model) score += 2;
          return { item: x, score: score };
        }).filter(function (r) { return r.score > 0; }).sort(function (a, b) {
          if (b.score !== a.score) return b.score - a.score;
          return (+a.item.price_aed || 0) - (+b.item.price_aed || 0);
        }).slice(0, 4).map(function (r) { return r.item; });
      }

      function channelPills(list) {
        return (list || []).map(function (ch) {
          var info = P.CHANNEL_INFO && P.CHANNEL_INFO[ch];
          return '<span class="badge badge-channel">' + (info ? T(info.en, info.ar) : esc(ch)) + "</span>";
        }).join(" ");
      }

      function ensureLightbox(realPhotos) {
        var lb = $("#pk-lightbox");
        if (!lb) {
          lb = document.createElement("div");
          lb.id = "pk-lightbox";
          lb.className = "pk-lightbox";
          lb.setAttribute("role", "dialog");
          lb.setAttribute("aria-modal", "true");
          lb.setAttribute("aria-label", "Photo zoom / تكبير الصورة");
          lb.hidden = true;
          document.body.appendChild(lb);
          document.addEventListener("keydown", function (e) {
            if (lb.hidden) return;
            if (e.key === "Escape") closeLb();
            else if (e.key === "ArrowRight") stepLb(1);
            else if (e.key === "ArrowLeft") stepLb(-1);
          });
          lb.addEventListener("click", function (e) { if (e.target === lb) closeLb(); });
        }
        var lbIdx = cur;
        function renderLb() {
          var total = realPhotos.length || 1;
          lbIdx = ((lbIdx % total) + total) % total;
          lb.innerHTML =
            '<div class="pk-lb-bar"><span class="badge badge-new">' + (lbIdx + 1) + " / " + total + '</span><button type="button" class="btn btn-ghost btn-sm" id="lb-close">' + T("Close (Esc)", "إغلاق") + "</button></div>" +
            '<div class="pk-lb-stage"><img src="' + esc(realPhotos[lbIdx]) + '" alt="' + esc(P.pick(it.name_en, it.name_ar)) + '"></div>' +
            (total > 1 ? '<div class="pk-lb-nav"><button type="button" class="btn btn-ghost btn-sm" id="lb-prev">' + T("← Previous", "السابق →") + '</button><button type="button" class="btn btn-ghost btn-sm" id="lb-next">' + T("Next →", "← التالي") + "</button></div>" : "");
          $("#lb-close", lb).addEventListener("click", closeLb);
          var prev = $("#lb-prev", lb), next = $("#lb-next", lb);
          if (prev) prev.addEventListener("click", function () { stepLb(-1); });
          if (next) next.addEventListener("click", function () { stepLb(1); });
        }
        function stepLb(d) { lbIdx += d; renderLb(); }
        function closeLb() { lb.hidden = true; }
        return {
          open: function (i) { if (!realPhotos.length) return; lbIdx = i || 0; lb.hidden = false; renderLb(); }
        };
      }

      function draw() {
        var used = it.condition === "used";
        var realPhotos = (it.photo_urls || []).filter(Boolean).map(P.url);
        var photos = realPhotos.slice(); while (photos.length < 2) photos.push("");
        var slots = photos.slice(0, Math.max(4, photos.length)); while (slots.length < 4) slots.push("");
        var totalPhotos = realPhotos.length || 1;
        if (cur >= realPhotos.length && realPhotos.length) cur = 0;
        var lb = ensureLightbox(realPhotos);
        var words = P.usedCondWords(it);
        var condWordHtml = words ? T(words[0], words[1]) : T("Not specified", "غير محددة");
        var previewHref = P.withChannel(P.url("order-preview.html?id=" + encodeURIComponent(it.id)) + (location.hash.indexOf("#vin=") === 0 ? location.hash : ""));
        var alts = getAlternatives();

        /* WhatsApp inquiry: public part name and number only; clean URL drops extra query parameters and fragments. */
        var inquiryName = String(P.pick(it.name_en, it.name_ar) || "");
        var inquiryNo = String(it.part_number == null ? "" : it.part_number);
        var inquiryUrl = P.withChannel(P.url("part.html?id=" + encodeURIComponent(it.id)));
        var inquiryText = P.lang() === "ar"
          ? "مرحباً Partklo، عندي استفسار عن هذه القطعة (استفسار فقط وليس طلب شراء): " + inquiryName + " — رقم القطعة " + inquiryNo + " — " + inquiryUrl
          : "Hello Partklo, I have an inquiry about this part (inquiry only, not a purchase order): " + inquiryName + " — Part No. " + inquiryNo + " — " + inquiryUrl;
        var inquiryBase = (P.cfg && P.cfg.contact && P.cfg.contact.whatsapp_link) || P.waBase || "https://wa.me/971528352776";
        var inquiryHref = inquiryBase + "?text=" + encodeURIComponent(inquiryText);

        document.title = P.pick(it.name_en, it.name_ar) + " — Partklo (dev)";
        root.innerHTML =
          '<nav class="crumbs" aria-label="Breadcrumb"><a href="' + P.withChannel(P.url("catalog.html")) + '">' + T("Catalog", "الكتالوج") + "</a> / " + P.catName(it.category) + "</nav>" +
          '<div class="detail"><div><div class="gallery-main" id="gallery-stage" role="button" tabindex="0" aria-label="' + (P.lang() === "ar" ? "تكبير الصورة" : "Zoom photo") + '">' +
          (photos[cur] ? '<img src="' + esc(photos[cur]) + '" alt="' + esc(P.pick(it.name_en, it.name_ar)) + '"><span class="gallery-zoom-hint"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35M11 8v6M8 11h6"/></svg>' + T("Tap to zoom", "اضغط للتكبير") + '</span><span class="gallery-counter ltr">' + (cur + 1) + " / " + totalPhotos + "</span>" : '<div class="slot-empty">' + T("Photo slot", "مكان صورة") + "</div>") + "</div>" +
          '<div class="thumbs">' + slots.map(function (p, i) { return '<button type="button" data-ph="' + i + '" aria-current="' + (i === cur) + '" aria-label="Photo ' + (i + 1) + '"' + (p ? "" : " disabled") + ">" + (p ? '<img src="' + esc(p) + '" alt="">' : '<span class="slot-empty">' + T("Photo slot " + (i + 1), "صورة " + (i + 1)) + "</span>") + "</button>"; }).join("") + "</div>" +
          P.codesBlock(it, "codes-under-photo") +
          (used ? '<p class="faint" style="margin-top:12px;font-size:13px">' + T("Used parts must have at least 2 photos of the actual part.", "القطع المستعملة لازم يكون لها صورتان على الأقل للقطعة نفسها.") + (it.is_sample ? " " + T("These are SAMPLE placeholder images.", "هذه صور توضيحية تجريبية.") : "") + "</p>" : "") +
          "</div><div>" +
          '<div class="badges" style="margin-bottom:12px">' + P.condBadges(it, true) + P.sampleBadge(it) + P.channelBadge() + "</div>" +
          "<h1 style=\"font-size:clamp(24px,3.4vw,36px)\">" + esc(P.pick(it.name_en, it.name_ar)) + "</h1>" +
          '<div class="price" style="font-size:30px">' + P.money(it.price_aed) + (it.is_sample ? ' <small>' + T("sample price — example only", "سعر تجريبي — للتوضيح فقط") + "</small>" : "") + ' <small>' + T("retail per piece", "تجزئة للقطعة") + "</small></div>" +
          (it.stock_qty !== undefined && it.stock_qty !== null ? '<p class="faint stock-line" style="font-size:13px;margin:6px 0 0">' + T("Stock: ", "المخزون: ") + '<span class="ltr">' + (+it.stock_qty || 0) + "</span>" + (it.is_sample ? " · " + T("Sample data — pre-launch", "بيانات تجريبية للتوضيح فقط") : "") + "</p>" : "") +
          (it.tire_size ? '<p class="faint" style="font-size:13px;margin:6px 0 0">' + T("Tyre size: ", "مقاس الإطار: ") + '<span class="ltr">' + esc(it.tire_size) + "</span>" + (it.load_speed_index ? " · " + T("Load/speed index: ", "مؤشر الحمولة/السرعة: ") + '<span class="ltr">' + esc(it.load_speed_index) + "</span>" : "") + (it.dot_week ? " · DOT " + '<span class="ltr">' + String(it.dot_week).padStart(2, "0") + "/" + esc(it.dot_year) + "</span>" : "") + "</p>" : "") +
          '<div class="wholesale-slot" data-wholesale-for="' + esc(it.id) + '"></div>' +
          (used ? '<div class="cond-box-prominent" data-used-callout><div class="cond-box-head"><h3>' + T("Used part condition (Class C)", "حالة القطعة المستعملة (تصنيف C)") + '</h3><span class="cond-word-pill">' + T("Condition: ", "الحالة: ") + condWordHtml + "</span></div>" +
            (it.chassis_display ? '<div class="cond-donor-row"><span>' + T("Donor vehicle chassis (partly hidden):", "شاصي المركبة المصدر (مخفي جزئياً):") + '</span><b class="mono ltr">' + esc(it.chassis_display) + "</b></div>" : "") +
            '<p style="margin:6px 0 6px">' + (it.notes ? esc(it.notes) : T("No additional supplier notes provided.", "لم يضف المورد ملاحظات إضافية.")) + "</p>" +
            '<p class="faint" style="margin:0;font-size:13px">' + T("Condition as stated by the supplier in words only (Excellent / Fair / Poor). Always review all photos before ordering.", "الحالة كما ذكرها المورد بالكلمات فقط (ممتازة / متوسطة / ضعيفة). راجع جميع الصور قبل الطلب.") + "</p></div>" : "") +
          '<table class="spec" aria-label="' + (P.lang() === "ar" ? "مواصفات القطعة" : "Part specifications") + '"><tbody>' +
          "<tr><th>" + T("Part No.", "رقم القطعة") + '</th><td class="mono ltr">' + esc(it.part_number) + "</td></tr>" +
          "<tr><th>" + T("Serial / stamped code", "الرقم التسلسلي / الكود المحفور") + '</th><td>' + (String(it.serial_or_stamped_code || "").trim() ? '<span class="mono ltr">' + esc(it.serial_or_stamped_code) + "</span>" : '<span class="faint">' + T("Not stamped / not provided by supplier", "غير محفور / لم يوفّره المورد") + "</span>") + "</td></tr>" +
          "<tr><th>" + T("Classification (A / B / C)", "التصنيف (A / B / C)") + "</th><td>" + P.partTypeLabel(it) + "</td></tr>" +
          (it.brand ? "<tr><th>" + T("Brand", "العلامة التجارية") + "</th><td>" + esc(it.brand) + "</td></tr>" : "") +
          (it.country_of_origin ? "<tr><th>" + T("Country of origin", "بلد المنشأ") + "</th><td>" + esc(it.country_of_origin) + "</td></tr>" : "") +
          "<tr><th>" + T("Eligible channels", "الأقسام المؤهلة") + '</th><td><div class="badges">' + channelPills(it.trade_channels) + "</div></td></tr>" +
          "<tr><th>" + T("Vehicle compatibility", "المركبة المتوافقة") + "</th><td>" + esc([it.make, it.model].filter(Boolean).join(" ")) + (P.years(it) ? ' · <span class="ltr">' + P.years(it) + "</span>" : "") + "</td></tr>" +
          "<tr><th>" + T("Category", "الفئة") + "</th><td>" + P.catName(it.category) + "</td></tr>" +
          "<tr><th>" + T("Condition", "الحالة") + "</th><td>" + (used ? (T("Used — ", "مستعمل — ") + condWordHtml) : T("New", "جديد")) + "</td></tr>" +
          (it.chassis_display ? "<tr><th>" + T("Chassis No. (VIN)", "رقم الشاصي") + '</th><td><span class="mono ltr">' + esc(it.chassis_display) + "</span>" + (P.cfg.show_full_vin ? "" : '<div class="faint" style="font-size:12.5px">' + T("Partly hidden for privacy.", "مخفي جزئياً للخصوصية.") + "</div>") + "</td></tr>" : "") +
          "<tr><th>" + T("Supplier", "المورد") + "</th><td>" + P.supplierPublicLabel(it) + "</td></tr>" +
          (it.local_delivery && P.channel === "local_uae" ? "<tr data-local-delivery-attrs=\"1\"><th>" + T("Delivery data (supplier emirate, weight, dimensions)", "بيانات التوصيل (إمارة المورّد، الوزن، الأبعاد)") + "</th><td>" +
            T("Supplier emirate: ", "إمارة المورّد: ") + "<b>" + esc(P.pick(it.local_delivery.supplier_emirate_en, it.local_delivery.supplier_emirate_ar)) + "</b><br>" +
            T("Weight: ", "الوزن: ") + '<b class="ltr">' + esc(it.local_delivery.weight_kg) + " kg</b> · " + T("Dimensions: ", "الأبعاد: ") + '<b class="ltr">' + esc((it.local_delivery.dimensions_cm || []).join(" × ")) + " cm</b><br>" +
            T("Chargeable weight: ", "الوزن المحتسب: ") + '<b class="ltr">' + esc(it.local_delivery.chargeable_kg) + " kg</b>" +
            (it.local_delivery.is_sample ? ' <span class="badge badge-sample">' + T("Sample data — pre-launch", "بيانات تجريبية للتوضيح فقط") + "</span>" : "") + "</td></tr>" : "") +
          "<tr><th>" + T("Availability", "التوفر") + "</th><td>" + (it.in_stock ? T("In stock per supplier's last update", "متوفر حسب آخر تحديث من المورد") : T("Out of stock", "غير متوفر")) + "</td></tr>" +
          "</tbody></table>" +
          '<div class="notice" style="margin-bottom:16px"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg><div><p>' + T("Check fitment by part number before ordering. Counterfeit or fake-branded parts (fake OEM or unauthorized logos) are strictly prohibited across all categories.", "تأكد من التوافق برقم القطعة قبل الطلب. يُمنع منعاً باتاً عرض أي قطع مقلّدة أو تحمل شعار وكالة أو علامة تجارية مزيفة في جميع الفئات.") + "</p></div></div>" +
          '<div class="detail-actions">' +
          (used ? '<span class="faint" style="font-size:13.5px">' + T("Quantity: 1 (single used item)", "الكمية: 1 (قطعة مستعملة واحدة)") + "</span>" : '<div class="qty"><button type="button" data-q="-1" aria-label="-">−</button><span>' + qty + '</span><button type="button" data-q="1" aria-label="+">+</button></div>') +
          '<button class="btn btn-primary" id="add-detail">' + T("Add to cart", "أضف للسلة") + "</button>" +
          '<div class="part-inquiry"><a class="btn btn-inquiry" id="part-inquiry" href="' + esc(inquiryHref) + '" target="_blank" rel="noopener noreferrer" aria-describedby="part-inquiry-note">' +
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z"/></svg>' +
          T("Ask about this part on WhatsApp", "استفسار عن القطعة عبر واتساب") + '</a>' +
          '<p class="part-inquiry-note" id="part-inquiry-note">' + T("Inquiry only, not a purchase order.", "هذا استفسار فقط وليس طلب شراء") + "</p></div>" +
          '<a class="btn btn-ghost" id="btn-order-preview" href="' + esc(previewHref) + '">' + T("Preview pre-payment confirmation (dev prototype)", "معاينة خطوة التأكيد قبل الدفع (نسخة تطوير)") + "</a></div>" +
          '<div class="compare-detail">' + (P.comparePick ? P.comparePick(it) : "") + "</div>" +
          '<p class="faint" style="margin-top:16px;font-size:13px">' + T("Same-day delivery and workshop ordering: coming later, not live.", "التوصيل في نفس اليوم والطلب من الورشة: قريباً، غير مفعّل.") + "</p>" +
          "</div></div>" +
          (alts.length ? '<section class="alt-section" id="alternatives"><div class="sec-head"><div><h2>' + T("Alternatives & related parts", "بدائل ومقترحات متوافقة") + "</h2><p>" + T("Other eligible parts in the same channel (" + (P.CHANNEL_INFO[P.channel] ? P.CHANNEL_INFO[P.channel].en : P.channel) + ") matching this category or vehicle.", "قطع أخرى مؤهلة ضمن نفس القسم (" + (P.CHANNEL_INFO[P.channel] ? P.CHANNEL_INFO[P.channel].ar : P.channel) + ") في نفس الفئة أو المركبة.") + '</p></div></div><div class="cards">' +
            alts.map(function (a) {
              var diff = (+a.price_aed || 0) - (+it.price_aed || 0);
              var diffHtml = diff === 0
                ? '<span class="alt-diff same">' + T("Same price", "نفس السعر") + "</span>"
                : (diff < 0
                  ? '<span class="alt-diff lower">' + T("AED " + Math.abs(diff) + " lower", "أقل بـ " + Math.abs(diff) + " درهم") + "</span>"
                  : '<span class="alt-diff higher">' + T("AED " + diff + " higher", "أعلى بـ " + diff + " درهم") + "</span>");
              var aHref = P.withChannel(P.url("part.html?id=" + encodeURIComponent(a.id)));
              return '<article class="card' + (a.condition === "used" ? " is-used" : "") + '" data-alt-id="' + esc(a.id) + '">' +
                '<a class="card-media" href="' + esc(aHref) + '" tabindex="-1" aria-hidden="true"><img loading="lazy" src="' + esc(P.photo(a, 0)) + '" alt=""><div class="badges">' + P.sampleBadge(a) + "</div></a>" +
                '<div class="card-body"><div class="badges">' + P.condBadges(a) + "</div>" +
                '<h3 class="card-title"><a href="' + esc(aHref) + '">' + esc(P.pick(a.name_en, a.name_ar)) + "</a></h3>" +
                '<div class="meta"><span>' + T("Part No.", "رقم القطعة") + ': <b class="mono ltr">' + esc(a.part_number) + "</b></span><span>" + esc([a.make, a.model].filter(Boolean).join(" ")) + (P.years(a) ? ' · <span class="ltr">' + P.years(a) + "</span>" : "") + "</span></div>" +
                diffHtml +
                (P.comparePick ? P.comparePick(a) : "") +
                '<div class="card-foot"><div class="price">' + P.money(a.price_aed) + '</div><a class="btn btn-ghost btn-sm" href="' + esc(aHref) + '">' + T("View part", "عرض القطعة") + "</a></div></div></article>";
            }).join("") + "</div></section>" : "") +
          '<div class="part-sticky-bar" id="part-sticky-bar"><div class="part-sticky-price ltr">' + P.money(it.price_aed) + '</div><div class="part-sticky-actions"><button type="button" class="btn btn-ghost btn-sm" id="sticky-add">' + T("Add", "أضف") + '</button><a class="btn btn-primary btn-sm" href="' + esc(previewHref) + '">' + T("Review & Confirm", "راجع وأكّد الطلب") + "</a></div></div>";

        var stage = $("#gallery-stage", root);
        if (stage && realPhotos.length) {
          stage.addEventListener("click", function () { lb.open(cur); });
          stage.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); lb.open(cur); } });
        }
        root.querySelectorAll("[data-ph]").forEach(function (b) { b.addEventListener("click", function () { cur = +b.dataset.ph; draw(); }); });
        root.querySelectorAll("[data-q]").forEach(function (b) { b.addEventListener("click", function () { qty = Math.max(1, Math.min(20, qty + +b.dataset.q)); draw(); }); });
        $("#add-detail").addEventListener("click", function () { P.cart.add(it, used ? 1 : qty); P.toast(T("Added to cart", "أُضيفت إلى السلة")); });
        var stAdd = $("#sticky-add");
        if (stAdd) stAdd.addEventListener("click", function () { P.cart.add(it, used ? 1 : qty); P.toast(T("Added to cart", "أُضيفت إلى السلة")); });
      }
      P.waPart = { en: it.name_en || it.name_ar, ar: it.name_ar || it.name_en, id: it.id };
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

  /* Item 18: checkout is locked to one trade channel. Only that channel's delivery / shipping and clearing
     options are rendered, and cart lines not eligible for the channel are flagged (never silently moved). */
  var coSel = { shipping: "", clearing: "", emirate: "", consent: false };
  /* Items 22-23: checkout local delivery is quoted by the server shipment endpoint (same logic as order-preview):
     lines grouped per supplier into shipments, quantity respected, fees summed. */
  var coLd = { emirate: "", lines: [], quote: null, loading: false, selections: {}, seq: 0 };
  function coLocalHtml() {
    if (coLd.emirate && coLd.lines && !coLd.lines.length && !coLd.loading) {
      return '<p class="faint ld-hint" style="font-size:12.5px;margin:4px 0">' + T("Add a local UAE listing to the cart, or open checkout from a part page, to calculate delivery from the supplier emirate, your emirate and the chargeable weight.", "أضف عرضاً من قناة التوصيل المحلي إلى السلة، أو افتح صفحة الدفع من صفحة القطعة، لحساب التوصيل حسب إمارة المورّد وإمارتك والوزن المحتسب.") + "</p>";
    }
    return P.localShipmentsHtml(coLd, { namePrefix: "co-shipping", firstId: "co-shipping-box", totalsId: "co-ld-totals" });
  }
  function coLocalRefresh() {
    var seq = ++coLd.seq;
    P.localDeliveryLines().then(function (lines) {
      if (seq !== coLd.seq || P.channel !== "local_uae") return;
      coLd.lines = lines;
      if (!coLd.emirate || !lines.length) { coLd.quote = null; coLd.loading = false; coLocalRedraw(); return; }
      coLd.loading = true; coLocalRedraw();
      P.localShipmentsQuote(lines, coLd.emirate, coLd.selections).then(function (res) {
        if (seq !== coLd.seq || P.channel !== "local_uae") return;
        coLd.loading = false; coLd.quote = res;
        if (res.status === 400 && res.data && res.data.error === "delivery_option_not_offered") { coLd.selections = {}; }
        coLocalRedraw();
      }).catch(function () {
        if (seq !== coLd.seq) return;
        coLd.loading = false; coLd.quote = { status: 0, data: { error_en: "This feature is not active before launch.", error_ar: "هذه الميزة غير مفعّلة قبل الإطلاق." } };
        coLocalRedraw();
      });
    });
  }
  function coLocalRedraw() {
    var host = $("#co-ld-host"); if (!host) return;
    host.innerHTML = coLocalHtml();
    host.querySelectorAll('input[type="radio"]').forEach(function (r) {
      r.addEventListener("change", function () {
        var no = this.name.indexOf("-shipping-") >= 0 ? this.name.split("-").pop() : "1";
        coLd.selections[no] = this.value;
        coLocalRefresh();
      });
    });
    coSel.shipping = P.localFirstShipmentOption(coLd);
  }
  function checkoutChannelOptions() {
    var box = $("#co-channel-options"); if (!box) return;
    var host = $("#channel-switcher");
    P.renderChannelSwitcher(host, { mode: "buttons" });
    var ch = P.channel;
    var ld = $("#co-local-delivery"); if (ld) ld.hidden = ch !== "local_uae";
    /* Item 22: the disabled "same-day" placeholder is hidden in the local channel (no documented express coverage). */
    if (ld) ld.querySelectorAll("label.check").forEach(function (l) { if (/Same-day|نفس اليوم/.test(l.textContent)) l.hidden = ch === "local_uae"; });
    if (!ch) { box.innerHTML = ""; return; }
    var ships = P.CHANNEL_SHIPPING[ch], clrs = P.CHANNEL_CLEARING[ch];
    if (ch !== "local_uae" && !ships.some(function (x) { return x.id === coSel.shipping; })) coSel.shipping = ships[0].id;
    if (clrs.length && !clrs.some(function (x) { return x.id === coSel.clearing; })) coSel.clearing = clrs[0].id;
    if (!clrs.length) coSel.clearing = "not_applicable";
    var h = '<section class="panel co-channel" id="co-channel-panel" data-channel="' + ch + '">' +
      '<h2 style="font-size:22px">' + (ch === "local_uae" ? T("Local UAE delivery", "التوصيل المحلي داخل الإمارات") : (ch === "import" ? T("Import shipping &amp; UAE import customs", "شحن الاستيراد والتخليص الجمركي للاستيراد") : T("Export shipping &amp; destination clearing", "شحن التصدير والتخليص في الوجهة"))) + " " + P.channelBadge(ch) + "</h2>" +
      '<p class="muted" style="margin:0 0 10px">' + T(P.CHANNEL_INFO[ch].desc_en, P.CHANNEL_INFO[ch].desc_ar) + "</p>" +
      (ch === "local_uae" ? "" : '<fieldset class="op-fieldset" id="co-shipping-box" data-channel="' + ch + '"><legend>' + T("Shipping option (sample)", "خيار الشحن (تجريبي)") + "</legend>" +
      ships.map(function (x) { return '<label class="op-radio"><input type="radio" name="co-shipping" value="' + x.id + '"' + (coSel.shipping === x.id ? " checked" : "") + '><span><strong>' + T(x.en, x.ar) + '</strong> <small class="ltr faint">(' + P.money(x.aed) + " " + T("sample", "تجريبي") + ")</small></span></label>"; }).join("") +
      "</fieldset>");
    if (ch === "local_uae") {
      h += '<div class="field" id="co-emirate-box"><label for="co-emirate-channel">' + T("Delivery emirate (7 emirates)", "إمارة التوصيل (الإمارات السبع)") + '</label><select id="co-emirate-channel"><option value="">—</option>' +
        P.EMIRATES.map(function (e) { return '<option value="' + e[0] + '"' + (coSel.emirate === e[0] ? " selected" : "") + ">" + esc(e[1] + " / " + e[2]) + "</option>"; }).join("") + "</select></div>" +
        '<div id="co-ld-host">' + coLocalHtml() + "</div>" +
        '<p class="faint" id="co-local-note" style="font-size:12.5px">' + T("Local UAE Delivery: delivery within the UAE only. No international shipping and no customs clearing options apply.", "التوصيل المحلي داخل الإمارات: توصيل داخل الإمارات فقط. لا تنطبق خيارات الشحن الدولي ولا التخليص الجمركي.") + "</p>";
    } else {
      h += '<fieldset class="op-fieldset" id="co-clearing-box" data-channel="' + ch + '"><legend>' + (ch === "import" ? T("UAE import customs clearing", "التخليص الجمركي للاستيراد في الإمارات") : T("Destination customs clearing (optional separate choice)", "التخليص الجمركي في الوجهة (خيار اختياري منفصل)")) + "</legend>" +
        clrs.map(function (c) { return '<label class="op-radio"><input type="radio" name="co-clearing" value="' + c.id + '"' + (coSel.clearing === c.id ? " checked" : "") + '><span><strong>' + T(c.en, c.ar) + '</strong><small class="faint">' + T(c.note_en, c.note_ar) + "</small></span></label>"; }).join("") +
        (clrs.some(function (c) { return c.id === coSel.clearing && c.consent; }) ? '<label class="op-consent"><input type="checkbox" id="co-consent"' + (coSel.consent ? " checked" : "") + '><span>' + T("I explicitly consent to sharing the required shipment and consignee details with the clearing agent for customs clearance.", "أوافق صراحةً على مشاركة بيانات الشحنة والمستلم مع وكيل التخليص لإتمام إجراءات التخليص الجمركي.") + "</span></label>" : "") +
        "</fieldset>";
    }
    h += '<div id="co-channel-mismatch"></div>' +
      '<p style="margin:10px 0 0"><a class="btn btn-ghost btn-sm" id="co-open-preview" href="' + esc(P.withChannel(P.url("order-preview.html"), ch)) + '">' + T("Open the pre-payment confirmation step for this channel", "افتح خطوة التأكيد قبل الدفع لهذه القناة") + "</a></p></section>";
    box.innerHTML = h;
    box.querySelectorAll('input[name="co-shipping"]').forEach(function (r) { r.addEventListener("change", function () { coSel.shipping = this.value; }); });
    box.querySelectorAll('input[name="co-clearing"]').forEach(function (r) { r.addEventListener("change", function () { coSel.clearing = this.value; coSel.consent = false; checkoutChannelOptions(); }); });
    var em = $("#co-emirate-channel"); if (em) em.addEventListener("change", function () { coSel.emirate = this.value; coLd.emirate = this.value; coLd.selected = {}; coLocalRefresh(); });
    if (ch === "local_uae") { coLd.emirate = coSel.emirate; coLocalRefresh(); }
    var cb = $("#co-consent"); if (cb) cb.addEventListener("change", function () { coSel.consent = this.checked; });
    P.cart.lines().then(function (ls) {
      var bad = ls.filter(function (l) { return !P.inChannel(l.item, ch); });
      var m = $("#co-channel-mismatch"); if (!m) return;
      m.innerHTML = bad.length ? '<div class="notice notice-warn" id="co-mismatch-note"><div><p>' + T(bad.length + " cart item(s) are not eligible for this channel and cannot be ordered in it: ", bad.length + " من قطع السلة غير مؤهلة لهذه القناة ولا يمكن طلبها ضمنها: ") +
        bad.map(function (l) { return '<span class="mono ltr">' + esc(l.item.part_number) + "</span>"; }).join(", ") + "</p></div></div>" : "";
    });
  }

  pages.checkout = function () {
    var lines = [];
    checkoutChannelOptions();
    document.addEventListener("partklo:channel", checkoutChannelOptions);
    rerenderOnLang(checkoutChannelOptions);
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
