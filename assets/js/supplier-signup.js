/* Supplier interest form for the static preview. No submit, no storage, no uploads. */
(function () {
  "use strict";
  var form = document.getElementById("supplier-signup");
  if (!form) return;
  var P = window.Partklo;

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
    var contact = val("su-contact");
    if (!contact) { setErr("su-contact", "Enter an email or phone number.", "أدخل إيميلاً أو رقم هاتف."); ok = false; } else setErr("su-contact", "", "");
    var sku = val("su-sku");
    if (!/^\d+$/.test(sku)) { setErr("su-sku", "Enter the number of items as a whole number, 0 or more.", "أدخل عدد الأصناف كعدد صحيح، 0 أو أكثر."); ok = false; } else setErr("su-sku", "", "");
    if (!val("su-brands")) { setErr("su-brands", "Enter the brands you sell.", "أدخل العلامات التجارية التي تبيعها."); ok = false; } else setErr("su-brands", "", "");
    if (!val("su-format")) { setErr("su-format", "Choose the catalogue format.", "اختر صيغة الكتالوج."); ok = false; } else setErr("su-format", "", "");
    if (!val("su-licence")) { setErr("su-licence", "Enter the UAE trade licence number.", "أدخل رقم الرخصة التجارية الإماراتية."); ok = false; } else setErr("su-licence", "", "");
    var exp = val("su-expiry");
    if (!exp) { setErr("su-expiry", "Enter the licence expiry date.", "أدخل تاريخ انتهاء الرخصة."); ok = false; }
    else {
      var today = new Date();
      var ymd = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
      if (exp < ymd) { setErr("su-expiry", "This licence expiry date has passed. A valid UAE trade licence is required.", "تاريخ انتهاء هذه الرخصة قد مضى. مطلوب رخصة تجارية إماراتية سارية."); ok = false; }
      else setErr("su-expiry", "", "");
    }
    if (!salesValue()) { setErr("su-sales", "Choose wholesale, retail, or both.", "اختر جملة أو تجزئة أو الاثنين."); ok = false; } else setErr("su-sales", "", "");
    return ok;
  }
  function introLinks() {
    var company = val("su-company");
    var subject = "Supplier enquiry — Partklo";
    var body = "Company: " + company + "\nPlease contact us about supplier registration. Licence details will be sent later through a channel confirmed by Partklo.";
    var mail = document.getElementById("su-mail");
    var wa = document.getElementById("su-wa");
    if (mail) mail.href = "mailto:partners@partklo.parts?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    if (wa) wa.href = "https://wa.me/971528352776?text=" + encodeURIComponent("Supplier enquiry — Partklo. Company: " + company);
  }
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  var check = document.getElementById("su-check");
  if (check) check.addEventListener("click", function () {
    var ok = validate();
    var status = document.getElementById("su-status");
    if (status) status.innerHTML = ok
      ? P.T("The details look complete. Registration is not open yet, and nothing was sent or saved.", "البيانات تبدو مكتملة. التسجيل غير مفعّل بعد، ولم يُرسل أو يُحفظ شيء.")
      : P.T("Please correct the highlighted fields.", "يرجى تصحيح الحقول المحددة.");
    introLinks();
  });
  form.addEventListener("input", introLinks);
  introLinks();
  window.addEventListener("pagehide", function () { form.reset(); introLinks(); });
})();

