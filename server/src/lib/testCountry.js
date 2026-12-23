import { parseRequestMeta } from "./geo.js";

// Test mode: `?ccc=MX` makes the site treat the visitor as being in that
// country (ad whitelist, ad selection, automatic language). The override is
// kept in a session cookie so it survives plain <a href> navigation and the
// client-side /api/ads call; `?ccc=off` clears it. Recorded stats (Visit /
// AdClick) keep the REAL country so analytics are not polluted.
const COOKIE = "ccc";
const CODE_RE = /^[A-Za-z]{2}$/;

export function testCountryMiddleware(req, res, next) {
  const q = req.query.ccc;
  if (typeof q === "string") {
    if (CODE_RE.test(q)) {
      req.testCountry = q.toUpperCase();
      res.cookie(COOKIE, req.testCountry, { sameSite: "lax" });
    } else {
      req.testCountry = null;
      res.clearCookie(COOKIE);
    }
  } else {
    const c = req.cookies?.[COOKIE];
    req.testCountry = typeof c === "string" && CODE_RE.test(c) ? c.toUpperCase() : null;
  }
  next();
}

// Country used for ad targeting / language: the test override if set, else
// the GeoIP country of the request IP.
export function effectiveCountry(req, ip) {
  return req.testCountry ?? parseRequestMeta(ip, "").country;
}
