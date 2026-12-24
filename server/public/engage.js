// Reports how long the page was actually visible and how far it was scrolled.
// Sent on hide/unload (sendBeacon survives navigation) and once after 15s of
// engagement, so a dropped beacon on tab kill still leaves a signal.
(function () {
  var s = document.currentScript;
  var id = s && s.getAttribute("data-visit");
  if (!id) return;
  var total = 0;
  var since = document.visibilityState === "visible" ? Date.now() : 0;
  var maxScroll = 0;
  var sentMilestone = false;

  function readScroll() {
    var doc = document.documentElement;
    var scrollable = (doc.scrollHeight || 0) - window.innerHeight;
    var pct = scrollable > 0 ? ((window.pageYOffset || doc.scrollTop || 0) / scrollable) * 100 : 100;
    if (pct > maxScroll) maxScroll = Math.min(100, Math.round(pct));
  }
  function activeMs() {
    return total + (since ? Date.now() - since : 0);
  }
  function send() {
    readScroll();
    var body = JSON.stringify({ id: id, ms: activeMs(), scroll: maxScroll });
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon("/api/track/engagement", new Blob([body], { type: "application/json" }));
        return;
      }
    } catch (e) {}
    try {
      fetch("/api/track/engagement", { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: true });
    } catch (e) {}
  }

  window.addEventListener("scroll", readScroll, { passive: true });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") {
      if (since) total += Date.now() - since;
      since = 0;
      send();
    } else {
      since = Date.now();
    }
  });
  window.addEventListener("pagehide", function () {
    send();
  });
  setTimeout(function () {
    if (!sentMilestone) {
      sentMilestone = true;
      send();
    }
  }, 15000);
  readScroll();
})();
