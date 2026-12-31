/* Partklo-owned Interactive Visual Vehicle Diagram (Phase 1 SVG — universal for all vehicles/VINs). DEVELOPMENT ONLY. */
(function () {
  "use strict";
  var P = window.Partklo;
  if (!P) return;
  var T = P.T, esc = P.esc;

  var VIEWS = [
    { id: "side", en: "Side view", ar: "المنظر الجانبي" },
    { id: "top", en: "Top view", ar: "المنظر العلوي" },
    { id: "underbody", en: "Underbody view", ar: "بطن وأسفل السيارة" }
  ];

  var ZONES = [
    {
      id: "engine", cat: "engine",
      en: "Engine", ar: "المحرك",
      desc_en: "Under the hood: engine block, belts, gaskets, mounts, and sensors.",
      desc_ar: "تحت غطاء المحرك: المحرك، السيور، الجازكيتات، كراسي المحرك، والحساسات.",
      parts: [
        ["Cylinder head / gaskets", "رأس المحرك / الجازكيت"],
        ["Timing belt / chain kit", "سير / جنزير التايمن"],
        ["Engine mounts", "كراسي المحرك"],
        ["Intake & throttle body", "الثروتل ومجرى الهواء"]
      ],
      views: ["side", "top"]
    },
    {
      id: "cooling", cat: "cooling",
      en: "Cooling", ar: "التبريد",
      desc_en: "Front cooling stack: radiator, fans, water pump, and hoses.",
      desc_ar: "نظام التبريد الأمامي: الرديتر، المراوح، طرمبة الماء، والخراطيم.",
      parts: [
        ["Radiator", "الرديتر"],
        ["Cooling fan assembly", "مروحة التبريد"],
        ["Water pump & thermostat", "طرمبة الماء والثرموستات"],
        ["Radiator hoses", "خراطيم الرديتر"]
      ],
      views: ["side", "top", "underbody"]
    },
    {
      id: "electrical", cat: "electrical",
      en: "Electrical", ar: "الكهرباء",
      desc_en: "Charging, starting, battery cables, alternators, and control modules.",
      desc_ar: "الشحن والتشغيل: الدينمو، السلف، الأسلاك، الحساسات، وعلب الفيوزات.",
      parts: [
        ["Alternator", "دينمو الشحن"],
        ["Starter motor", "السلف (بادئ التشغيل)"],
        ["Sensors & relays", "الحساسات والكتاوت"],
        ["Wiring harness & switches", "الضفيرة والمفاتيح الكهربائية"]
      ],
      views: ["side", "top"]
    },
    {
      id: "lighting", cat: "lighting",
      en: "Lighting", ar: "الإضاءة",
      desc_en: "Front and rear lamps, fog lights, and signal assemblies.",
      desc_ar: "الأنوار الأمامية والخلفية، كشافات الضباب، وإشارات الانعطاف.",
      parts: [
        ["Headlight assembly", "شمعة / مصباح أمامي"],
        ["Tail light assembly", "إسطب / مصباح خلفي"],
        ["Fog lamps", "كشافات الضباب"],
        ["Turn signal lamps", "إشارات الانعطاف"]
      ],
      views: ["side", "top"]
    },
    {
      id: "brakes", cat: "brakes",
      en: "Brakes", ar: "الفرامل",
      desc_en: "Front and rear braking components at the wheels.",
      desc_ar: "مكونات الفرامل الأمامية والخلفية عند العجلات.",
      parts: [
        ["Brake pads (front / rear)", "فحمات الفرامل (أمامي / خلفي)"],
        ["Brake discs / rotors", "هوبات الفرامل"],
        ["Brake calipers", "كليبر الفرامل"],
        ["Brake hoses & sensors", "ليات وحساسات الفرامل"]
      ],
      views: ["side", "underbody"]
    },
    {
      id: "front_suspension", cat: "suspension",
      en: "Front Suspension", ar: "التعليق الأمامي",
      desc_en: "Front shocks, control arms, steering linkage, and wheel hubs.",
      desc_ar: "المساعدات الأمامية، المقصات، أذرعة الدركسون، والفلنجات الأمامية.",
      parts: [
        ["Front shock absorber / strut", "مساعد أمامي"],
        ["Control arms & ball joints", "المقصات والركب"],
        ["Tie rods & steering rack", "أذرعة ودودة الدركسون"],
        ["Front wheel bearing / hub", "رمان بلي / فلنجة أمامية"]
      ],
      views: ["side", "underbody"]
    },
    {
      id: "rear_suspension", cat: "suspension",
      en: "Rear Suspension", ar: "التعليق الخلفي",
      desc_en: "Rear shocks, springs, bushings, and rear axle links.",
      desc_ar: "المساعدات الخلفية، اليايات، الجلد، وأذرعة المحور الخلفي.",
      parts: [
        ["Rear shock absorber", "مساعد خلفي"],
        ["Coil / leaf springs", "اليايات / السست الخلفية"],
        ["Rear trailing arms", "أذرعة التعليق الخلفي"],
        ["Stabilizer links & bushings", "مسمار التوازن والجلد"]
      ],
      views: ["side", "underbody"]
    },
    {
      id: "transmission", cat: "transmission",
      en: "Transmission & Drivetrain", ar: "ناقل الحركة ونظام الدفع",
      desc_en: "Gearbox, clutch, driveshaft, CV axles, and differential under the vehicle.",
      desc_ar: "القير، الكلتش، عمود الكردان، العكوس، والدفرنس أسفل السيارة.",
      parts: [
        ["Gearbox / transmission", "القير (ناقل الحركة)"],
        ["Clutch kit / torque converter", "طقم الكلتش / البطيخة"],
        ["CV axles & driveshaft", "العكوس وعمود الكردان"],
        ["Differential & mounts", "الدفرنس وكراسي القير"]
      ],
      views: ["underbody", "side"]
    },
    {
      id: "exhaust_underbody", cat: "other",
      en: "Exhaust & Underbody", ar: "العادم وبطن السيارة",
      desc_en: "Exhaust pipes, muffler, catalytic converter, skid plates, and underbody shields.",
      desc_ar: "شكمان ومواسير العادم، الدبة، الصاجة السفلية، وحمايات بطن السيارة.",
      parts: [
        ["Exhaust manifold & pipes", "الاقزوز ومواسير العادم"],
        ["Muffler / silencer", "دبة الشكمان"],
        ["Underbody skid plate", "صاجة حماية بطن السيارة"],
        ["Fuel tank & underbody lines", "خزان الوقود والخطوط السفلية"]
      ],
      views: ["underbody", "side"]
    },
    {
      id: "body", cat: "body",
      en: "Body & Exterior", ar: "الهيكل والخارجي",
      desc_en: "Doors, bumpers, fenders, hood, grille, and side mirrors.",
      desc_ar: "الأبواب، الصدامات، الرفارف، الكبوت، الشبك الأمامي، والمرايا الجانبية.",
      parts: [
        ["Doors & door shells", "الأبواب"],
        ["Front & rear bumpers", "الصدام الأمامي والخلفي"],
        ["Fenders & hood", "الرفارف والكبوت"],
        ["Side mirrors & grille", "المرايا الجانبية والشبك"]
      ],
      views: ["side", "top"]
    },
    {
      id: "filters", cat: "filters",
      en: "Filters & Service", ar: "الفلاتر والصيانة",
      desc_en: "Routine maintenance parts: oil, air, cabin, and fuel filters.",
      desc_ar: "قطع الصيانة الدورية: فلتر الزيت، فلتر الهواء، فلتر المكيف، وفلتر البنزين.",
      parts: [
        ["Oil filter", "فلتر الزيت"],
        ["Engine air filter", "فلتر هواء المحرك"],
        ["Cabin / AC filter", "فلتر المكيف"],
        ["Fuel filter & spark plugs", "فلتر الوقود والبواجي"]
      ],
      views: ["top", "side"]
    },
    {
      id: "interior", cat: "interior",
      en: "Interior", ar: "المقصورة الداخلية",
      desc_en: "Cabin trim, dashboard, switches, steering wheel, and seats.",
      desc_ar: "الطبلون، أزرار التحكم، الدركسون، المكيف الداخلي، والمقاعد.",
      parts: [
        ["Dashboard & trim", "الطبلون والديكورات"],
        ["AC control & switches", "لوحة المكيف والأزرار"],
        ["Steering wheel & column", "الدركسون والعمود"],
        ["Seats & seatbelts", "المقاعد وأحزمة الأمان"]
      ],
      views: ["top", "side"]
    }
  ];

  function byId(id) {
    return ZONES.filter(function (z) { return z.id === id; })[0] || null;
  }

  function byCategory(cat) {
    return ZONES.filter(function (z) { return z.cat === cat; })[0] || ZONES[0];
  }

  function zoneEl(id, active, attrs, inner) {
    var z = byId(id);
    var label = z ? (z.en + " / " + z.ar) : id;
    return '<g class="vd-zone' + (active === id ? " is-active" : "") + '" data-vd-zone="' + id + '" role="button" tabindex="0" aria-pressed="' + (active === id) + '" aria-label="' + esc(label) + '"' + (attrs || "") + ">" + inner + "</g>";
  }

  function svgSide(active) {
    return '<svg class="vd-svg" viewBox="0 0 760 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Partklo side vehicle diagram">' +
      '<defs><linearGradient id="vdBodyGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#e2e8f0"/></linearGradient></defs>' +
      /* Ground line */
      '<line x1="36" y1="242" x2="724" y2="242" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="6 6"/>' +
      /* Base vehicle silhouette (Partklo-owned original geometry) */
      '<path d="M84 188 L88 142 Q94 124 124 118 L218 106 L282 64 Q306 54 360 54 L496 54 Q544 54 574 86 L618 112 L666 122 Q682 128 684 150 L684 188 Q684 198 670 200 L632 200 A54 54 0 0 0 524 200 L246 200 A54 54 0 0 0 138 200 L98 200 Q84 198 84 188 Z" fill="url(#vdBodyGrad)" stroke="#334155" stroke-width="2.5"/>' +
      /* Cabin windows */
      '<path d="M294 68 L398 68 L398 112 L238 112 Z" fill="#dbeafe" stroke="#64748b" stroke-width="1.6"/>' +
      '<path d="M412 68 L500 68 Q530 68 552 92 L572 112 L412 112 Z" fill="#dbeafe" stroke="#64748b" stroke-width="1.6"/>' +
      /* Wheels */
      '<circle cx="192" cy="198" r="44" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>' +
      '<circle cx="192" cy="198" r="24" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>' +
      '<circle cx="578" cy="198" r="44" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>' +
      '<circle cx="578" cy="198" r="24" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>' +
      /* Clickable zones */
      zoneEl("cooling", active, "", '<rect x="88" y="132" width="38" height="46" rx="7" class="vd-hit"/><text x="107" y="159" class="vd-lbl">1</text>') +
      zoneEl("lighting", active, "", '<rect x="86" y="114" width="34" height="16" rx="5" class="vd-hit"/><rect x="652" y="120" width="30" height="20" rx="5" class="vd-hit"/><text x="103" y="126" class="vd-lbl">2</text>') +
      zoneEl("engine", active, "", '<rect x="132" y="116" width="82" height="52" rx="9" class="vd-hit"/><text x="173" y="146" class="vd-lbl">3</text>') +
      zoneEl("electrical", active, "", '<rect x="218" y="116" width="46" height="36" rx="8" class="vd-hit"/><text x="241" y="138" class="vd-lbl">4</text>') +
      zoneEl("filters", active, "", '<rect x="218" y="156" width="46" height="28" rx="7" class="vd-hit"/><text x="241" y="174" class="vd-lbl">5</text>') +
      zoneEl("body", active, "", '<rect x="276" y="118" width="234" height="68" rx="10" class="vd-hit"/><text x="393" y="156" class="vd-lbl">6</text>') +
      zoneEl("interior", active, "", '<rect x="304" y="72" width="222" height="38" rx="8" class="vd-hit"/><text x="415" y="96" class="vd-lbl">7</text>') +
      zoneEl("brakes", active, "", '<circle cx="192" cy="198" r="22" class="vd-hit"/><circle cx="578" cy="198" r="22" class="vd-hit"/><text x="192" y="203" class="vd-lbl">8</text>') +
      zoneEl("front_suspension", active, "", '<rect x="148" y="168" width="36" height="24" rx="6" class="vd-hit"/><text x="166" y="184" class="vd-lbl">9</text>') +
      zoneEl("rear_suspension", active, "", '<rect x="534" y="168" width="42" height="24" rx="6" class="vd-hit"/><text x="555" y="184" class="vd-lbl">10</text>') +
      zoneEl("transmission", active, "", '<rect x="276" y="190" width="114" height="24" rx="7" class="vd-hit"/><text x="333" y="206" class="vd-lbl">11</text>') +
      zoneEl("exhaust_underbody", active, "", '<rect x="398" y="194" width="128" height="20" rx="7" class="vd-hit"/><text x="462" y="208" class="vd-lbl">12</text>') +
      /* Orientation cue */
      '<text x="90" y="34" class="vd-dir">' + T("FRONT", "الأمام") + '</text>' +
      '<text x="646" y="34" class="vd-dir">' + T("REAR", "الخلف") + '</text>' +
      "</svg>";
  }

  function svgTop(active) {
    return '<svg class="vd-svg" viewBox="0 0 760 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Partklo top vehicle diagram">' +
      '<rect x="92" y="42" width="576" height="196" rx="54" fill="#f1f5f9" stroke="#334155" stroke-width="2.5"/>' +
      /* Windshield & rear glass */
      '<path d="M276 62 L322 68 L322 212 L276 218 Z" fill="#dbeafe" stroke="#64748b" stroke-width="1.6"/>' +
      '<path d="M518 68 L560 62 L560 218 L518 212 Z" fill="#dbeafe" stroke="#64748b" stroke-width="1.6"/>' +
      /* Mirrors */
      '<rect x="278" y="26" width="28" height="16" rx="5" fill="#cbd5e1" stroke="#334155" stroke-width="1.5"/>' +
      '<rect x="278" y="238" width="28" height="16" rx="5" fill="#cbd5e1" stroke="#334155" stroke-width="1.5"/>' +
      /* Clickable zones */
      zoneEl("lighting", active, "", '<rect x="96" y="54" width="24" height="36" rx="6" class="vd-hit"/><rect x="96" y="190" width="24" height="36" rx="6" class="vd-hit"/><rect x="640" y="56" width="24" height="36" rx="6" class="vd-hit"/><rect x="640" y="188" width="24" height="36" rx="6" class="vd-hit"/><text x="108" y="76" class="vd-lbl">2</text>') +
      zoneEl("cooling", active, "", '<rect x="102" y="98" width="28" height="84" rx="7" class="vd-hit"/><text x="116" y="144" class="vd-lbl">1</text>') +
      zoneEl("engine", active, "", '<rect x="138" y="88" width="90" height="104" rx="10" class="vd-hit"/><text x="183" y="144" class="vd-lbl">3</text>') +
      zoneEl("electrical", active, "", '<rect x="234" y="62" width="38" height="68" rx="8" class="vd-hit"/><text x="253" y="100" class="vd-lbl">4</text>') +
      zoneEl("filters", active, "", '<rect x="234" y="148" width="38" height="68" rx="8" class="vd-hit"/><text x="253" y="186" class="vd-lbl">5</text>') +
      zoneEl("interior", active, "", '<rect x="330" y="72" width="180" height="136" rx="12" class="vd-hit"/><text x="420" y="144" class="vd-lbl">7</text>') +
      zoneEl("body", active, "", '<rect x="328" y="44" width="186" height="22" rx="6" class="vd-hit"/><rect x="328" y="214" width="186" height="22" rx="6" class="vd-hit"/><rect x="568" y="76" width="66" height="128" rx="10" class="vd-hit"/><text x="601" y="144" class="vd-lbl">6</text>') +
      '<text x="94" y="26" class="vd-dir">' + T("FRONT", "الأمام") + '</text>' +
      '<text x="634" y="26" class="vd-dir">' + T("REAR", "الخلف") + '</text>' +
      "</svg>";
  }

  function svgUnderbody(active) {
    return '<svg class="vd-svg" viewBox="0 0 760 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Partklo underbody vehicle diagram">' +
      /* Chassis rails */
      '<rect x="92" y="44" width="576" height="192" rx="48" fill="#0f172a" fill-opacity="0.06" stroke="#475569" stroke-width="2" stroke-dasharray="7 5"/>' +
      '<line x1="150" y1="88" x2="610" y2="88" stroke="#64748b" stroke-width="5" stroke-linecap="round"/>' +
      '<line x1="150" y1="192" x2="610" y2="192" stroke="#64748b" stroke-width="5" stroke-linecap="round"/>' +
      /* Axles */
      '<line x1="192" y1="54" x2="192" y2="226" stroke="#475569" stroke-width="6"/>' +
      '<line x1="572" y1="54" x2="572" y2="226" stroke="#475569" stroke-width="6"/>' +
      /* Clickable zones */
      zoneEl("cooling", active, "", '<rect x="104" y="96" width="32" height="88" rx="7" class="vd-hit"/><text x="120" y="144" class="vd-lbl">1</text>') +
      zoneEl("brakes", active, "", '<rect x="172" y="44" width="40" height="26" rx="6" class="vd-hit"/><rect x="172" y="210" width="40" height="26" rx="6" class="vd-hit"/><rect x="552" y="44" width="40" height="26" rx="6" class="vd-hit"/><rect x="552" y="210" width="40" height="26" rx="6" class="vd-hit"/><text x="192" y="61" class="vd-lbl">8</text>') +
      zoneEl("front_suspension", active, "", '<rect x="156" y="76" width="72" height="128" rx="10" class="vd-hit"/><text x="192" y="144" class="vd-lbl">9</text>') +
      zoneEl("transmission", active, "", '<rect x="242" y="106" width="166" height="68" rx="10" class="vd-hit"/><text x="325" y="144" class="vd-lbl">11</text>') +
      zoneEl("exhaust_underbody", active, "", '<rect x="418" y="94" width="112" height="92" rx="10" class="vd-hit"/><text x="474" y="144" class="vd-lbl">12</text>') +
      zoneEl("rear_suspension", active, "", '<rect x="538" y="76" width="72" height="128" rx="10" class="vd-hit"/><text x="574" y="144" class="vd-lbl">10</text>') +
      '<text x="94" y="26" class="vd-dir">' + T("FRONT UNDERBODY", "مقدمة أسفل السيارة") + '</text>' +
      '<text x="570" y="26" class="vd-dir">' + T("REAR UNDERBODY", "مؤخرة أسفل السيارة") + '</text>' +
      "</svg>";
  }

  function svgForView(view, active) {
    if (view === "top") return svgTop(active);
    if (view === "underbody") return svgUnderbody(active);
    return svgSide(active);
  }

  function renderSnippet(zoneOrCat) {
    var z = byId(zoneOrCat) || byCategory(zoneOrCat);
    var view = (z && z.views && z.views[0]) || "side";
    return '<div class="vd-snippet">' +
      '<div class="vd-snippet-head"><span>' + T("Vehicle diagram location (Partklo SVG)", "موقع القطعة على المخطط البصري (رسم Partklo)") + '</span><strong>' + T(z.en, z.ar) + "</strong></div>" +
      svgForView(view, z.id) +
      "</div>";
  }

  function mount(container, opts) {
    opts = opts || {};
    var state = { view: "side", zone: opts.initialZone || "" };

    function selectZone(zoneId) {
      state.zone = (state.zone === zoneId) ? "" : zoneId;
      var z = byId(state.zone);
      if (z && z.views.indexOf(state.view) < 0) state.view = z.views[0];
      render();
      if (opts.onSelect) opts.onSelect(z);
    }

    function setCategory(cat) {
      if (!cat) { state.zone = ""; render(); return; }
      var cur = byId(state.zone);
      if (cur && cur.cat === cat) { render(); return; }
      var matched = byCategory(cat);
      if (matched && matched.cat === cat) {
        state.zone = matched.id;
        if (matched.views.indexOf(state.view) < 0) state.view = matched.views[0];
      } else {
        state.zone = "";
      }
      render();
    }

    function render() {
      var active = byId(state.zone);
      var counts = opts.getCategoryCounts ? opts.getCategoryCounts() : {};
      var vinLabel = opts.getVinLabel ? opts.getVinLabel() : "";

      var viewTabs = VIEWS.map(function (v) {
        return '<button type="button" class="vd-tab' + (state.view === v.id ? " is-active" : "") + '" data-vd-view="' + v.id + '" aria-pressed="' + (state.view === v.id) + '">' + T(v.en, v.ar) + "</button>";
      }).join("");

      var zoneBtns = ZONES.map(function (z) {
        var c = counts[z.cat] || 0;
        return '<button type="button" class="vd-zbtn' + (state.zone === z.id ? " is-active" : "") + '" data-vd-zone="' + z.id + '" aria-pressed="' + (state.zone === z.id) + '">' +
          '<span>' + T(z.en, z.ar) + '</span>' +
          '<small>' + c + "</small></button>";
      }).join("");

      var detailHtml = "";
      if (active) {
        var countForCat = counts[active.cat] || 0;
        detailHtml = '<div class="vd-detail">' +
          '<div class="vd-detail-head">' +
            '<div><h4>' + T(active.en, active.ar) + '</h4><p class="faint">' + T(active.desc_en, active.desc_ar) + "</p></div>" +
            '<button type="button" class="btn btn-ghost btn-sm" data-vd-clear="1">' + T("Clear zone", "إلغاء تحديد المنطقة") + "</button>" +
          "</div>" +
          '<div class="vd-subparts">' + active.parts.map(function (pt) {
            return '<span class="vd-sp">' + T(pt[0], pt[1]) + "</span>";
          }).join("") + "</div>" +
          '<p class="vd-detail-foot">' +
            (countForCat > 0
              ? T("Showing " + countForCat + " sample listing(s) in this category below. Confirm exact fitment by part number.", "تظهر أدناه " + countForCat + " قطعة تجريبية ضمن هذه الفئة. يرجى التأكد من التوافق برقم القطعة.")
              : T("No sample listings are loaded in this sub-zone yet. Try another zone or message us on WhatsApp with your VIN and part photo.", "لا توجد قطع تجريبية محمّلة في هذه المنطقة الفرعية حالياً. جرّب منطقة أخرى أو تواصل معنا عبر الواتساب مع رقم الشاصي وصورة القطعة.")) +
          "</p></div>";
      } else {
        detailHtml = '<div class="vd-detail vd-detail-idle"><p class="faint" style="margin:0">' +
          T("Click any zone on the diagram or choose from the zone buttons below to browse parts without needing technical part names.", "اضغط على أي منطقة في المخطط أو اختر من أزرار المناطق أدناه لتصفّح القطع بسهولة بدون الحاجة لمعرفة الاسم الفني للقطعة.") +
          "</p></div>";
      }

      container.innerHTML =
        '<div class="vd-card">' +
          '<div class="vd-top">' +
            '<div>' +
              '<div class="vd-title-row"><h3>' + T("Interactive visual vehicle diagram", "المخطط البصري التفاعلي للسيارة") + '</h3><span class="badge badge-sample">' + T("Universal · All cars & VINs", "شامل · لجميع السيارات وأرقام الشاصي") + "</span></div>" +
              '<p class="faint vd-sub">' + T("Works for all vehicle types, makes, models, and VINs without exception (including GCC-spec and unrecognized VINs).", "يعمل لجميع أنواع وماركات وموديلات السيارات وأرقام الشاصي بدون أي استثناء (بما في ذلك مواصفات الخليج والأرقام غير المعروفة).") + (vinLabel ? ' <strong class="mono ltr">' + esc(vinLabel) + "</strong>" : "") + "</p>" +
            "</div>" +
            '<div class="vd-tabs" role="tablist" aria-label="Diagram views">' + viewTabs + "</div>" +
          "</div>" +
          '<div class="vd-stage">' + svgForView(state.view, state.zone) + "</div>" +
          '<div class="vd-zlist" aria-label="Vehicle zones">' + zoneBtns + "</div>" +
          detailHtml +
        "</div>";

      container.querySelectorAll("[data-vd-view]").forEach(function (b) {
        b.addEventListener("click", function () { state.view = b.dataset.vdView; render(); });
      });
      container.querySelectorAll("[data-vd-zone]").forEach(function (el) {
        el.addEventListener("click", function () { selectZone(el.dataset.vdZone); });
        el.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectZone(el.dataset.vdZone); }
        });
      });
      var clr = container.querySelector("[data-vd-clear]");
      if (clr) clr.addEventListener("click", function () { state.zone = ""; render(); if (opts.onSelect) opts.onSelect(null); });
    }

    render();
    return { render: render, setCategory: setCategory, getState: function () { return state; } };
  }

  window.PartkloDiagram = {
    ZONES: ZONES,
    VIEWS: VIEWS,
    byId: byId,
    byCategory: byCategory,
    mount: mount,
    renderSnippet: renderSnippet
  };
})();
