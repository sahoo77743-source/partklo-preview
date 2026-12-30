/* Home search tabs. External file so the page CSP allows it. */
(function () {
  "use strict";
  var P = window.Partklo;
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".search-tab"));
  if (!tabs.length) return;
  function show(id) {
    tabs.forEach(function (tab) {
      var on = tab.id === id;
      tab.setAttribute("aria-selected", String(on));
      var panel = document.getElementById(tab.getAttribute("aria-controls"));
      if (panel) panel.hidden = !on;
    });
  }
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () { show(tab.id); });
  });
  var chassis = document.getElementById("chassis-search");
  if (chassis) chassis.addEventListener("submit", function (e) {
    e.preventDefault();
    var msg = document.getElementById("v-vin-msg");
    var input = document.getElementById("v-vin");
    var olderBox = document.getElementById("v-vin-older");
    var vin = P.normVin(input ? input.value : "");
    var older = !!(olderBox && olderBox.checked);
    if (msg) msg.innerHTML = "";
    if (!vin) {
      if (msg) msg.innerHTML = '<span class="err-text">' + P.T("Enter a chassis number (VIN)", "أدخل رقم الشاصي") + "</span>";
      return;
    }
    var r = P.validateVin(vin, older);
    if (!r.ok) {
      if (msg) msg.innerHTML = '<span class="err-text">' + P.T(r.en, r.ar) + "</span>";
      return;
    }
    location.href = P.url("catalog.html#vin=" + encodeURIComponent(vin) + (older ? "&older=1" : ""));
  });
})();
