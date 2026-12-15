// Minimal Meta (Facebook) Pixel loader, callable from anywhere so events
// never fire before the pixel script exists.

export function initPixel(pixelId) {
  if (!pixelId || typeof window === "undefined") return false;

  if (!window.fbq) {
    const fbq = function (...args) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    };
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    window.fbq = fbq;
    if (!window._fbq) window._fbq = fbq;

    const script = document.createElement("script");
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(script);
  }

  window.__fbPixelInit ??= {};
  if (!window.__fbPixelInit[pixelId]) {
    window.fbq("init", pixelId);
    window.__fbPixelInit[pixelId] = true;
  }
  return true;
}

export function trackPageView(pixelId) {
  if (initPixel(pixelId)) window.fbq("track", "PageView");
}

/** Sends a standard AddToCart event for a click on one of the site's ads. */
export function trackAdClick(pixelId, adId) {
  if (!initPixel(pixelId)) return;
  window.fbq(
    "track",
    "AddToCart",
    { content_ids: [adId], content_type: "product", content_name: `ad_${adId}` },
    { eventID: `adclick_${adId}_${Date.now()}` }
  );
}
