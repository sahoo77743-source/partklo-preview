/* Supplier interest form for the static preview. No submit, no storage, no uploads. */
(function () {
  "use strict";
  var form = document.getElementById("supplier-signup");
  if (!form) return;
  var P = window.Partklo;
  var emirates = {
    "Abu Dhabi": "أبوظبي",
    "Dubai": "دبي",
    "Sharjah": "الشارقة",
    "Ajman": "عجمان",
    "Umm Al Quwain": "أم القيوين",
    "Ras Al Khaimah": "رأس الخيمة",
    "Fujairah": "الفجيرة"
  };
  var formats = {
    csv: ["CSV", "CSV"], excel: ["Excel", "Excel"], pdf: ["PDF", "PDF"],
    api: ["API", "API"], link: ["Link", "رابط"], other: ["Other", "أخرى"]
  };
  var sales = {
    wholesale: ["Wholesale", "جملة"], retail: ["Retail", "تجزئة"], both: ["Both", "الاثنين"]
  };
  function has(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }

  function val(id) {
    var el = document.getElementById(id);
    return el ? String(el.value || "").trim() : "";
  }
  function setErr(id, en, ar) {
    var box = document.getElementById(id + "-err");
    var el = document.getElementById(id);
    if (box) box.innerHTML = en ? P.T(en, ar) : "";
    if (el) el.setAttribute("aria-invalid", en ? "true" : "false");
  }
  function salesValue() {
    var checked = form.querySelector('input[name="sales_mode"]:checked');
    return checked ? checked.value : "";
  }
  function validate() {
    var ok = true;
    if (!val("su-company")) { setErr("su-company", "Enter the company name.", "أدخل اسم الشركة."); ok = false; } else setErr("su-company", "", "");
    if (!has(emirates, val("su-emirate"))) { setErr("su-emirate", "Choose the emirate.", "اختر الإمارة."); ok = false; } else setErr("su-emirate", "", "");
    var contact = val("su-contact");
    if (!contact) { setErr("su-contact", "Enter an email or phone number.", "أدخل إيميلاً أو رقم هاتف."); ok = false; } else setErr("su-contact", "", "");
    var sku = val("su-sku");
    if (!/^\d+$/.test(sku)) { setErr("su-sku", "Enter the number of items as a whole number, 0 or more.", "أدخل عدد الأصناف كعدد صحيح، 0 أو أكثر."); ok = false; } else setErr("su-sku", "", "");
    if (!val("su-brands")) { setErr("su-brands", "Enter the brands you sell.", "أدخل العلامات التجارية التي تبيعها."); ok = false; } else setErr("su-brands", "", "");
    if (!has(formats, val("su-format"))) { setErr("su-format", "Choose the catalogue format.", "اختر صيغة الكتالوج."); ok = false; } else setErr("su-format", "", "");
    if (!val("su-licence")) { setErr("su-licence", "Enter the UAE trade licence number.", "أدخل رقم الرخصة التجارية الإماراتية."); ok = false; } else setErr("su-licence", "", "");
    var exp = val("su-expiry");
    if (!exp) { setErr("su-expiry", "Enter the licence expiry date.", "أدخل تاريخ انتهاء الرخصة."); ok = false; }
    else {
      var today = new Date();
      var ymd = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
      if (exp < ymd) { setErr("su-expiry", "This licence expiry date has passed. A valid UAE trade licence is required.", "تاريخ انتهاء هذه الرخصة قد مضى. مطلوب رخصة تجارية إماراتية سارية."); ok = false; }
      else setErr("su-expiry", "", "");
    }
    if (!has(sales, salesValue())) { setErr("su-sales", "Choose wholesale, retail, or both.", "اختر جملة أو تجزئة أو الاثنين."); ok = false; } else setErr("su-sales", "", "");
    return ok;
  }
  var prepared = document.getElementById("su-prepared");
  var message = document.getElementById("su-message");
  var mail = document.getElementById("su-mail");
  var wa = document.getElementById("su-wa");
  var status = document.getElementById("su-status");

  function clearPrepared() {
    prepared.hidden = true;
    message.value = "";
    mail.removeAttribute("href");
    wa.removeAttribute("href");
  }
  function L(en, ar) { return P.lang() === "ar" ? ar : en; }
  function normalize(v) {
    return String(v || "").toLowerCase()
      .replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 1632); })
      .replace(/[۰-۹]/g, function (c) { return String(c.charCodeAt(0) - 1776); });
  }
  function compact(v) { return normalize(v).replace(/[\s\-_./]/g, ""); }

  function prepare() {
    clearPrepared();
    if (!validate()) {
      status.innerHTML = P.T("Please correct the highlighted fields.", "يرجى تصحيح الحقول المحددة.");
      var first = form.querySelector('[aria-invalid="true"]');
      if (first && typeof first.focus === "function" && first.tagName !== "DIV") first.focus();
      else if (!salesValue()) form.querySelector('input[name="sales_mode"]').focus();
      return null;
    }
    var i = P.lang() === "ar" ? 1 : 0;
    var emirate = val("su-emirate");
    /* Explicit allow-list: the licence number is never part of the message. */
    var entries = [
      [L("Company", "الشركة"), val("su-company")],
      [L("Emirate", "الإمارة"), i ? emirates[emirate] : emirate],
      [L("Number of items (SKU count)", "عدد الأصناف"), val("su-sku")],
      [L("Brands", "العلامات التجارية"), val("su-brands")],
      [L("Catalogue format", "صيغة الكتالوج"), formats[val("su-format")][i]],
      [L("Sales type", "نوع البيع"), sales[salesValue()][i]],
      [L("Licence expiry date declared by supplier", "تاريخ انتهاء الرخصة حسب إفادة المورّد"), val("su-expiry")],
      [L("Licence status", "حالة الرخصة"), L("Expiry date has not passed; pending Partklo review", "تاريخ الانتهاء لم يمضِ؛ بانتظار مراجعة Partklo")],
      [L("Contact", "التواصل"), val("su-contact")]
    ];
    var subject = L("Supplier enquiry — Partklo", "استفسار مورد — Partklo");
    var text = subject + "\n" + entries.map(function (e) { return e[0] + ": " + e[1]; }).join("\n");

    /* Stop if the supplier also typed the licence number into another field. */
    var licence = normalize(val("su-licence"));
    var compactLicence = compact(licence);
    var leaked = normalize(text).indexOf(licence) !== -1 ||
      (compactLicence.length > 0 && entries.some(function (e) { return compact(e[1]).indexOf(compactLicence) !== -1; }));
    if (leaked) {
      status.innerHTML = P.T(
        "No message was prepared because another field appears to contain the licence number. Remove the licence number from the other fields or contact Partklo directly.",
        "لم تُجهّز الرسالة لأن حقلاً آخر يبدو أنه يحتوي على رقم الرخصة. احذف رقم الرخصة من الحقول الأخرى أو تواصل مع Partklo مباشرة.");
      return null;
    }

    var urls = {
      email: "mailto:partners@partklo.parts?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(text.replace(/\n/g, "\r\n")),
      whatsapp: "https://wa.me/971528352776?text=" + encodeURIComponent(text)
    };
    message.value = text;
    message.dir = i ? "rtl" : "ltr";
    mail.href = urls.email;
    wa.href = urls.whatsapp;
    prepared.hidden = false;
    status.innerHTML = P.T(
      "The message is ready. Review it and send it yourself. Nothing was saved by this page.",
      "الرسالة جاهزة. راجعها وأرسلها بنفسك. لم تحفظ هذه الصفحة أي بيانات.");
    return urls;
  }

  form.addEventListener("submit", function (e) { e.preventDefault(); });
  document.getElementById("su-check").addEventListener("click", function () {
    clearPrepared();
    var ok = validate();
    status.innerHTML = ok
      ? P.T("The details look complete. Registration is not open yet, and nothing was sent or saved.", "البيانات تبدو مكتملة. التسجيل غير مفعّل بعد، ولم يُرسل أو يُحفظ شيء.")
      : P.T("Please correct the highlighted fields.", "يرجى تصحيح الحقول المحددة.");
  });
  document.getElementById("su-email").addEventListener("click", function () {
    var urls = prepare();
    if (urls) window.location.href = urls.email;
  });
  document.getElementById("su-whatsapp").addEventListener("click", function () {
    var urls = prepare();
    if (urls) window.open(urls.whatsapp, "_blank", "noopener,noreferrer");
  });
  function changed() {
    clearPrepared();
    status.textContent = "";
  }
  form.addEventListener("input", changed);
  form.addEventListener("change", changed);
  document.addEventListener("partklo:lang", changed);
  window.addEventListener("pagehide", function () {
    form.reset();
    changed();
  });
  clearPrepared();
})();
