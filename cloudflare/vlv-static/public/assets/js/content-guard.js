/**
 * ViaLongeVita content guard — copy attribution + soft image hotlink resist.
 * Loads only on vialongevita.com; never blocks own CDN/assets.
 */
(function () {
  "use strict";
  var host = (location.hostname || "").toLowerCase();
  if (host !== "vialongevita.com" && host !== "www.vialongevita.com" && host !== "jidlo.vialongevita.com") {
    return;
  }
  var SOURCE = "Zdroj: ViaLongeVita.com — Ověřené protokoly zdraví a dlouhověkosti.";
  var SOURCE_EN = "Source: ViaLongeVita.com — Verified health and longevity protocols.";
  var isEn = (document.documentElement.lang || "").toLowerCase().indexOf("en") === 0;
  var label = isEn ? SOURCE_EN : SOURCE;

  document.addEventListener(
    "copy",
    function (ev) {
      try {
        var sel = String(window.getSelection && window.getSelection()) || "";
        if (sel.length <= 350) return;
        if (!ev.clipboardData) return;
        ev.preventDefault();
        ev.clipboardData.setData("text/plain", sel.replace(/\s+$/, "") + "\n\n" + label);
      } catch (_) {
        /* ignore */
      }
    },
    true
  );

  // Soft hotlink resist: images keep working on our hosts; referrer policy helps CDN.
  document.querySelectorAll("img[src*='vialongevita.com'], img[src^='/assets/']").forEach(function (img) {
    if (img.getAttribute("data-vlv-guard") === "1") return;
    img.setAttribute("data-vlv-guard", "1");
    img.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    img.addEventListener("dragstart", function (e) {
      e.preventDefault();
    });
    img.addEventListener("contextmenu", function (e) {
      // Allow own-site editors; block only obvious off-site embeds via empty src tricks — keep UX.
      if (e.target && e.target.closest && e.target.closest("[data-vlv-allow-img-menu]")) return;
    });
  });
})();
