/* Trade channels (decisions_log item 18): Local UAE Delivery | Export | Import. DEVELOPMENT ONLY.
   - Three completely separate buyer channels. A listing is shown in a channel ONLY if its stored
     trade_channels list contains that channel AND its supplier_zone_type is consistent with that list.
   - Zero guessing: a listing with missing / invalid / conflicting channel data is withheld everywhere.
   - The selected channel travels in the URL as ?channel=local_uae|export|import (default when absent: local_uae).
   - Supplier names are never shown: public label is "Supplier from the UAE" / "International supplier". */
(function () {
  "use strict";
  var P = window.Partklo;
  if (!P) return;
  var T = P.T, esc = P.esc;
  var CH = ["local_uae", "export", "import"];
  var ZONES = ["uae_mainland", "uae_free_zone_export_only", "international_import"];
  var LS = "partklo_dev_channel";
  P.CHANNELS = CH;
  P.CHANNEL_INFO = {
    local_uae: {
      en: "Local UAE Delivery", ar: "التوصيل المحلي داخل الإمارات",
      desc_en: "UAE mainland stock only, delivery across the 7 emirates. No export or import customs options.",
      desc_ar: "مخزون البر الرئيسي في الإمارات فقط، مع التوصيل إلى الإمارات السبع. بدون خيارات تخليص جمركي للتصدير أو الاستيراد."
    },
    export: {
      en: "Export", ar: "التصدير خارج الإمارات",
      desc_en: "Export-eligible UAE mainland and free-zone stock, international air / sea shipping and optional destination clearing.",
      desc_ar: "مخزون مؤهل للتصدير من البر الرئيسي والمناطق الحرة في الإمارات، شحن دولي جوي / بحري وتخليص جمركي اختياري في الوجهة."
    },
    import: {
      en: "Import", ar: "الاستيراد",
      desc_en: "Dedicated import sourcing channel, with import shipping and UAE import customs options only.",
      desc_ar: "قناة مستقلة لتوفير القطع بالاستيراد، مع خيارات شحن الاستيراد والتخليص الجمركي للاستيراد في الإمارات فقط."
    }
  };
  P.EMIRATES = [
    ["dubai", "Dubai", "دبي"], ["abu_dhabi", "Abu Dhabi", "أبوظبي"], ["sharjah", "Sharjah", "الشارقة"], ["ajman", "Ajman", "عجمان"],
    ["umm_al_quwain", "Umm Al Quwain", "أم القيوين"], ["ras_al_khaimah", "Ras Al Khaimah", "رأس الخيمة"], ["fujairah", "Fujairah", "الفجيرة"]
  ];
  /* Channel-locked options: each option belongs to exactly one channel. */
  P.CHANNEL_SHIPPING = {
    local_uae: [
      { id: "uae_standard", en: "Standard UAE Delivery (1–2 business days)", ar: "توصيل عادي داخل الإمارات (1–2 يوم عمل)", aed: 25 },
      { id: "uae_express", en: "Same-Day / Express UAE Delivery", ar: "توصيل سريع / في نفس اليوم داخل الإمارات", aed: 45 }
    ],
    export: [
      { id: "air_ddp", en: "Air Door-to-Door (DDP)", ar: "شحن جوي باب-لباب (DDP)", aed: 145 },
      { id: "air_airport", en: "Air Airport-to-Airport", ar: "شحن جوي مطار-لمطار", aed: 95 },
      { id: "sea_lcl", en: "Sea Freight (LCL)", ar: "شحن بحري جزئي (LCL)", aed: 65 }
    ],
    import: [
      { id: "import_air", en: "Import Air Freight to the UAE", ar: "شحن جوي للاستيراد إلى الإمارات", aed: 160 },
      { id: "import_sea_lcl", en: "Import Sea Freight (LCL) to a UAE port", ar: "شحن بحري جزئي (LCL) للاستيراد إلى ميناء في الإمارات", aed: 75 }
    ]
  };
  P.CHANNEL_CLEARING = {
    local_uae: [],
    export: [
      { id: "self_clearing", en: "Self-clearing via your own clearing agent", ar: "تخليص ذاتي عبر مخلّصك الخاص",
        note_en: "You handle destination customs clearing directly with your agent.", note_ar: "تتولى إجراءات التخليص الجمركي بنفسك عبر مخلّصك.", consent: false },
      { id: "partner_clearing", en: "Request clearing via the corridor clearing partner (subject to partner agreement)", ar: "طلب إسناد التخليص لوكيل التخليص المعتمد للممر (خاضع لاتفاقية الشريك)",
        note_en: "Optional assignment to the corridor's configured clearing partner once partner agreement is signed.", note_ar: "إسناد اختياري لوكيل التخليص المربوط بملف الممر بعد توقيع الاتفاقية.", consent: true }
    ],
    import: [
      { id: "import_own_agent", en: "Import customs clearing by your own UAE clearing agent", ar: "تخليص جمركي للاستيراد عبر مخلّصك الخاص في الإمارات",
        note_en: "You handle UAE import customs clearing directly with your own agent.", note_ar: "تتولى إجراءات التخليص الجمركي للاستيراد في الإمارات بنفسك عبر مخلّصك.", consent: false },
      { id: "import_partklo_coordination", en: "Request import clearing coordination through Partklo (subject to partner agreement)", ar: "طلب تنسيق التخليص الجمركي للاستيراد عبر Partklo (خاضع لاتفاقية الشريك)",
        note_en: "Optional coordination of UAE import customs clearing; available only once the partner agreement is signed.", note_ar: "تنسيق اختياري للتخليص الجمركي للاستيراد في الإمارات؛ متاح فقط بعد توقيع اتفاقية الشريك.", consent: true }
    ]
  };

  /* Strict stored-data check (mirror of importer/trade_channels.py listing_channels_ok). */
  P.channelsValid = function (it) {
    if (!it || !Array.isArray(it.trade_channels)) return false;
    var ch = it.trade_channels, z = it.supplier_zone_type;
    if (!ch.length || ZONES.indexOf(z) < 0) return false;
    for (var i = 0; i < ch.length; i++) {
      if (CH.indexOf(ch[i]) < 0 || ch.indexOf(ch[i]) !== i) return false;
      if (i > 0 && CH.indexOf(ch[i]) < CH.indexOf(ch[i - 1])) return false;
    }
    if (z === "uae_free_zone_export_only") return ch.length === 1 && ch[0] === "export";
    if (z === "international_import") return ch.length === 1 && ch[0] === "import";
    return ch.indexOf("import") < 0;
  };
  P.inChannel = function (it, ch) { return P.channelsValid(it) && it.trade_channels.indexOf(ch) >= 0; };

  function urlChannel() {
    var q = new URLSearchParams(location.search);
    if (!q.has("channel")) return null;
    return q.get("channel");
  }
  var raw = urlChannel();
  P.channelInvalid = raw !== null && CH.indexOf(raw) < 0;
  P.channel = (function () {
    if (raw !== null) {
      if (CH.indexOf(raw) >= 0) { try { localStorage.setItem(LS, raw); } catch (e) {} return raw; }
      return ""; /* invalid value: never guessed */
    }
    var s = ""; try { s = localStorage.getItem(LS) || ""; } catch (e) {}
    return CH.indexOf(s) >= 0 ? s : "local_uae";
  })();
  P.channelExplicit = raw !== null && !P.channelInvalid;
  P.setChannel = function (ch) {
    if (CH.indexOf(ch) < 0) return;
    P.channel = ch; P.channelInvalid = false;
    try { localStorage.setItem(LS, ch); } catch (e) {}
  };
  /* Add the current channel to an internal link (keeps hash). */
  P.withChannel = function (href, ch) {
    ch = ch || P.channel;
    if (!ch || !href) return href;
    var hash = "", i = href.indexOf("#");
    if (i >= 0) { hash = href.slice(i); href = href.slice(0, i); }
    if (/[?&]channel=/.test(href)) href = href.replace(/([?&])channel=[^&]*/, "$1channel=" + encodeURIComponent(ch));
    else href += (href.indexOf("?") >= 0 ? "&" : "?") + "channel=" + encodeURIComponent(ch);
    return href + hash;
  };
  P.channelLabel = function (ch) { var c = P.CHANNEL_INFO[ch]; return c ? T(c.en, c.ar) : T("Unknown channel", "قناة غير معروفة"); };
  P.channelBadge = function (ch) {
    ch = ch || P.channel;
    if (!P.CHANNEL_INFO[ch]) return "";
    return '<span class="badge badge-channel badge-channel-' + ch + '" data-channel-badge="' + ch + '">' + P.channelLabel(ch) + "</span>";
  };
  P.supplierPublicLabel = function (it) {
    if (it && it.supplier_zone_type === "international_import") return T("International supplier", "مورّد دولي");
    return T("Supplier from the UAE", "مورّد من دولة الإمارات");
  };
  /* WhatsApp inquiry for tyre and heavy-equipment details: same wording as part pages (decisions_log item 62). */
  P.listingInquiry = function (it, page) {
    var name = String(P.pick(it.name_en, it.name_ar) || "");
    var no = String(it.part_number == null ? "" : it.part_number);
    var url = P.withChannel(P.url(page + "?id=" + encodeURIComponent(it.id)));
    var text = P.lang() === "ar"
      ? "مرحباً Partklo، عندي استفسار عن هذه القطعة (استفسار فقط وليس طلب شراء): " + name + " — رقم القطعة " + no + " — " + url
      : "Hello Partklo, I have an inquiry about this part (inquiry only, not a purchase order): " + name + " — Part No. " + no + " — " + url;
    var base = (P.cfg && P.cfg.contact && P.cfg.contact.whatsapp_link) || P.waBase || "https://wa.me/971528352776";
    var href = base + "?text=" + encodeURIComponent(text);
    return '<div class="detail-actions listing-inquiry"><div class="part-inquiry"><a class="btn btn-inquiry" id="part-inquiry" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer" aria-describedby="part-inquiry-note">' +
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z"/></svg>' +
      T("Ask about this part on WhatsApp", "استفسار عن القطعة عبر واتساب") + '</a>' +
      '<p class="part-inquiry-note" id="part-inquiry-note">' + T("Inquiry only, not a purchase order.", "هذا استفسار فقط وليس طلب شراء") + "</p></div></div>";
  };

  P.listingChannelsBadges = function (it) {
    if (!P.channelsValid(it)) return '<span class="badge badge-sample">' + T("Channel data not verified — listing withheld", "بيانات القناة غير موثّقة — العرض محجوب") + "</span>";
    return it.trade_channels.map(function (c) { return '<span class="badge badge-channel badge-channel-' + c + '">' + P.channelLabel(c) + "</span>"; }).join("");
  };
  P.channelBlockHtml = function (it, ch, backHref) {
    var info = P.CHANNEL_INFO[ch];
    var links = P.channelsValid(it) ? it.trade_channels.map(function (c) {
      return '<a class="btn btn-ghost btn-sm" href="' + esc(P.withChannel(location.pathname.split("/").pop() + location.search.replace(/([?&])channel=[^&]*/, "").replace(/\?$/, ""), c)) + '">' + P.channelLabel(c) + "</a>";
    }).join(" ") : "";
    return '<div class="empty channel-blocked" id="channel-blocked" data-blocked-channel="' + esc(ch || "invalid") + '"><p><b>' +
      (info ? T("Blocked: this listing is not available in the " + info.en + " channel.", "محظور: هذا العرض غير متاح في قناة " + info.ar + ".")
            : T("Blocked: unknown trade channel in the link.", "محظور: قناة بيع غير معروفة في الرابط.")) + "</b></p><p>" +
      T("Each channel (Local UAE Delivery, Export, Import) shows only the listings eligible for it.", "كل قناة (التوصيل المحلي داخل الإمارات، التصدير خارج الإمارات، الاستيراد) تعرض فقط العروض المؤهلة لها.") +
      "</p>" + (links ? '<p>' + T("Available in: ", "متاح في: ") + links + "</p>" : "") +
      '<p><a href="' + esc(P.withChannel(backHref || "catalog.html", P.channelsValid(it) ? it.trade_channels[0] : "local_uae")) + '">' + T("Back to listings", "العودة إلى العروض") + "</a></p></div>";
  };

  /* Switcher. mode "links": anchors to the same page with ?channel=; mode "buttons": in-page switch (fires partklo:channel). */
  P.renderChannelSwitcher = function (host, opts) {
    opts = opts || {};
    if (!host) return;
    var counts = opts.counts || null;
    var cur = P.channel;
    var html = '<div class="channel-switch" role="group" aria-label="قناة البيع / Trade channel" data-channel-switcher>' +
      '<div class="channel-switch-title">' + T("Choose how you buy", "اختر طريقة الشراء") + "</div>" +
      '<div class="channel-switch-opts">' + CH.map(function (c) {
        var info = P.CHANNEL_INFO[c];
        var n = counts && counts[c] != null ? '<span class="channel-count" data-channel-count="' + c + '">' + counts[c] + "</span>" : "";
        var inner = '<span class="channel-name">' + T(info.en, info.ar) + "</span>" + n + '<small class="channel-desc">' + T(info.desc_en, info.desc_ar) + "</small>";
        if (opts.mode === "buttons") return '<button type="button" class="channel-opt" data-channel-opt="' + c + '" aria-pressed="' + (cur === c) + '">' + inner + "</button>";
        var href = opts.hrefFor ? opts.hrefFor(c) : P.withChannel(location.pathname.split("/").pop() + location.search + location.hash, c);
        return '<a class="channel-opt" data-channel-opt="' + c + '" href="' + esc(href) + '"' + (cur === c ? ' aria-current="true"' : "") + ">" + inner + "</a>";
      }).join("") + "</div>" +
      (P.channelInvalid ? '<div class="notice notice-warn channel-invalid" id="channel-invalid"><div><p>' + T("Unknown trade channel in the link. Choose Local UAE Delivery, Export or Import.", "قناة بيع غير معروفة في الرابط. اختر التوصيل المحلي داخل الإمارات أو التصدير خارج الإمارات أو الاستيراد.") + "</p></div></div>" : "") +
      "</div>";
    host.innerHTML = html;
    if (opts.mode === "buttons") {
      host.querySelectorAll("[data-channel-opt]").forEach(function (b) {
        b.addEventListener("click", function () {
          P.setChannel(b.dataset.channelOpt);
          try { history.replaceState(null, "", P.withChannel(location.pathname + location.search + location.hash, P.channel)); } catch (e) {}
          document.dispatchEvent(new CustomEvent("partklo:channel", { detail: P.channel }));
        });
      });
    }
  };
  P.channelCounts = function (items) {
    var out = {};
    CH.forEach(function (c) { out[c] = (items || []).filter(function (i) { return P.inChannel(i, c); }).length; });
    return out;
  };

  /* Carry the channel through internal links (nav, footer, cards) on click / after render. */
  function tagLinks(root) {
    if (!P.channel) return;
    (root || document).querySelectorAll('a[href]').forEach(function (a) {
      var h = a.getAttribute("href") || "";
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(h) && h.indexOf(location.origin) !== 0) return;
      var file = (a.pathname || "").split("/").pop();
      if (!/^(?:index|catalog|compare|heavy-equipment|tires|part|order-preview|checkout|cart)\.html$/.test(file)) return;
      if (a.hasAttribute("data-channel-opt")) return;
      if (a.closest("#channel-blocked")) return; /* links to the listing's own eligible channels */
      a.setAttribute("href", P.withChannel(h));
    });
  }
  P.tagChannelLinks = tagLinks;
  document.addEventListener("DOMContentLoaded", function () { setTimeout(function () { tagLinks(); }, 0); });
  if (window.MutationObserver) {
    var pending = false;
    new MutationObserver(function () {
      if (pending) return; pending = true;
      setTimeout(function () { pending = false; tagLinks(); }, 30);
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
})();
