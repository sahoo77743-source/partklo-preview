/* Static preview only: wholesale prices are never in public data. Show the registered-workshops note in each
   wholesale slot, with no sign-in link (workshop sign-in needs the dev server and is not active before launch). */
(function () {
  "use strict";
  var P = window.Partklo;
  if (!P) return;
  function fill() {
    var note = '<p class="muted wholesale-note" style="font-size:12.5px">' +
      P.T("Wholesale prices are available to registered workshops only — registration is not open before launch", "أسعار الجملة متاحة للورش المسجلة فقط — التسجيل غير مفعّل قبل الإطلاق") + "</p>";
    document.querySelectorAll("[data-wholesale-for]:empty, [data-wholesale-banner]:empty").forEach(function (el) { el.innerHTML = note; });
  }
  var scheduled = false;
  function schedule() { if (scheduled) return; scheduled = true; setTimeout(function () { scheduled = false; fill(); }, 30); }
  if (window.MutationObserver) new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("partklo:lang", schedule);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", schedule); else schedule();
})();
