// Deliberate client-side exception (see the plan doc): ad click tracking and
// the Facebook/Instagram in-app-browser escape must fire at the moment of
// interaction, on whichever content page the ad happens to render on - they
// can't be baked into server-rendered HTML. Ported from web/src/lib/adLink.js.
// Exposes window.handleAdClick(event, href) for inline onclick attributes.
(function () {
  var IN_APP_RE = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|FBSV|Messenger|Instagram/i;
  var ESCAPE_OUTCOME_TIMEOUT_MS = 2500;

  function detectInApp() {
    var ua = navigator.userAgent || "";
    if (!IN_APP_RE.test(ua)) return null;
    if (/Android/i.test(ua)) return "in_app_android";
    if (/iPhone|iPad|iPod/i.test(ua)) {
      return /Instagram/i.test(ua) ? "in_app_instagram_ios" : "in_app_ios";
    }
    return "in_app_other";
  }

  function parseAdHref(href) {
    var url = new URL(href, window.location.origin);
    var match = url.pathname.match(/^\/go\/([^/]+)/);
    if (!match) return null;
    return { adId: decodeURIComponent(match[1]), locale: url.searchParams.get("lang") };
  }

  function trackClick(adId, locale, path, clickId) {
    fetch("/api/track/click", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adId: adId, locale: locale, path: path, clickId: clickId }),
    }).catch(function () {});
  }

  function trackClickOutcome(clickId, outcome) {
    var url = "/api/track/click-outcome";
    var body = JSON.stringify({ clickId: clickId, outcome: outcome });
    if (navigator.sendBeacon) {
      var blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon(url, blob)) return;
    }
    fetch(url, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: body,
      keepalive: true,
    }).catch(function () {});
  }

  function watchEscapeOutcome(clickId) {
    var settled = false;
    function settle(outcome) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("blur", onHide);
      trackClickOutcome(clickId, outcome);
    }
    function onHide() {
      settle("opened");
    }
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") onHide();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onHide);
    window.addEventListener("blur", onHide);
    var timer = setTimeout(function () {
      settle("declined");
    }, ESCAPE_OUTCOME_TIMEOUT_MS);
  }

  function openAdLink(href) {
    var kind = detectInApp();
    var target = new URL(href, window.location.origin);
    var parsed = parseAdHref(href);

    var clickId = null;
    if (parsed) {
      clickId = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
      trackClick(parsed.adId, parsed.locale, window.location.pathname, clickId);
      target.searchParams.set("tracked", "1");
    }
    var targetUrl = target.toString();

    if (kind === "in_app_android") {
      window.location.href =
        "intent://" + target.host + target.pathname + target.search + "#Intent;scheme=https;" +
        "action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;" +
        "package=com.android.chrome;S.browser_fallback_url=" + encodeURIComponent(targetUrl) + ";end";
      if (clickId) watchEscapeOutcome(clickId);
    } else if (kind === "in_app_instagram_ios") {
      window.location.href = "instagram://extbrowser/?url=" + encodeURIComponent(targetUrl);
      if (clickId) watchEscapeOutcome(clickId);
    } else if (kind === "in_app_ios") {
      window.location.href = "x-safari-" + targetUrl;
      if (clickId) watchEscapeOutcome(clickId);
    } else if (kind === "in_app_other") {
      window.open(targetUrl, "_blank");
    } else {
      window.location.href = targetUrl;
    }
  }

  window.handleAdClick = function (event, href) {
    if (!detectInApp()) return true;
    event.preventDefault();
    openAdLink(href);
    return false;
  };
  window.openAdLink = openAdLink;
})();
