/* PW-18: home search-mode tabs (part number / vehicle / chassis) inside the Cars panel. External file for CSP. */
(function () {
  "use strict";
  var tabs = Array.prototype.slice.call(document.querySelectorAll("#mode-tabs [role=tab]"));
  if (!tabs.length) return;
  function show(id) {
    tabs.forEach(function (tab) {
      var on = tab.id === id;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      var panel = document.getElementById(tab.getAttribute("aria-controls"));
      if (panel) panel.hidden = !on;
    });
    /* The vehicle/chassis form wraps both panels; hide it on the part tab so no empty box shows. */
    var vf = document.getElementById("vehicle-search");
    if (vf) vf.hidden = id === "mode-part";
  }
  tabs.forEach(function (tab, idx) {
    tab.addEventListener("click", function () { show(tab.id); });
    tab.addEventListener("keydown", function (e) {
      var d = (e.key === "ArrowLeft" || e.key === "ArrowDown") ? 1 : (e.key === "ArrowRight" || e.key === "ArrowUp") ? -1 : 0;
      if (document.documentElement.dir !== "rtl") d = -d;
      if (!d) return;
      e.preventDefault();
      var next = tabs[(idx + d + tabs.length) % tabs.length];
      show(next.id); next.focus();
    });
  });
  show("mode-part");
})();
