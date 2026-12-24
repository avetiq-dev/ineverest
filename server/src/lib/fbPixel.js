// Meta (Facebook) Pixel, server-rendered into the page head. Controlled by the
// FB_PIXEL_ID env var (read per request, so setting it + restarting the
// service is enough); with no ID nothing is emitted.
//
// - every content page: PageView
// - /go/:adId page that opens in a real browser: PageView + AddToCart for the
//   clicked ad (in-app browsers that are about to escape to the external
//   browser get no events - the external browser's page load sends them).

export function fbPixelId() {
  const id = (process.env.FB_PIXEL_ID || "").trim();
  return /^\d{5,20}$/.test(id) ? id : null;
}

export function fbPixelSnippet({ addToCartAdId } = {}) {
  const id = fbPixelId();
  if (!id) return "";
  const addToCart = addToCartAdId
    ? `fbq('track','AddToCart',${JSON.stringify({
        content_ids: [addToCartAdId],
        content_type: "product",
        content_name: `ad_${addToCartAdId}`,
      })},{eventID:${JSON.stringify(`adclick_${addToCartAdId}_${Date.now()}`)}});`
    : "";
  return `<script>
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${id}');fbq('track','PageView');${addToCart}
<\/script>`;
}
