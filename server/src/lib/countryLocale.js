import geoip from "geoip-lite";

// ISO 3166-1 alpha-2 country -> site locale. Several countries share a
// language (e.g. the Spanish-speaking countries all map to "es"), so this is
// a many-to-one map; ad targeting (see routes/public.js /ads) still keys off
// the raw country code, independent of this language grouping.
export const COUNTRY_TO_LOCALE = {
  RU: "ru",
  AM: "hy",
  UZ: "uz",
  UA: "uk",
  KG: "ky",
  TJ: "tg",
  AZ: "az",
  MD: "ro",
  BY: "be",
  TR: "tr",
  MX: "es",
  CL: "es",
  AR: "es",
  VE: "es",
  CO: "es",
  EC: "es",
  CR: "es",
  PE: "es",
  BO: "es",
  GT: "es",
  ES: "es",
  BR: "pt",
  PT: "pt",
  ID: "id",
  BD: "bn",
  TH: "th",
  KH: "km",
  LK: "si",
  PK: "ur",
  MY: "ms",
  PH: "tl",
  KR: "ko",
  JP: "ja",
  VN: "vi",
  CA: "fr",
  FR: "fr",
  NP: "ne",
  QA: "ar",
  MO: "zh",
  CN: "zh",
  TW: "zh",
  HK: "zh",
};

// Countries with dedicated ad targeting (see Ad.country column) — used to
// populate the admin "Country" select. Several share a locale above, but
// each still gets its own ad row.
export const COUNTRIES = [
  { code: "UZ", name: "Uzbekistan" },
  { code: "UA", name: "Ukraine" },
  { code: "KG", name: "Kyrgyzstan" },
  { code: "TJ", name: "Tajikistan" },
  { code: "AZ", name: "Azerbaijan" },
  { code: "AM", name: "Armenia" },
  { code: "MD", name: "Moldova" },
  { code: "BY", name: "Belarus" },
  { code: "TR", name: "Turkey" },
  { code: "MX", name: "Mexico" },
  { code: "CL", name: "Chile" },
  { code: "AR", name: "Argentina" },
  { code: "VE", name: "Venezuela" },
  { code: "CO", name: "Colombia" },
  { code: "EC", name: "Ecuador" },
  { code: "CR", name: "Costa Rica" },
  { code: "BR", name: "Brazil" },
  { code: "PE", name: "Peru" },
  { code: "BO", name: "Bolivia" },
  { code: "GT", name: "Guatemala" },
  { code: "ID", name: "Indonesia" },
  { code: "BD", name: "Bangladesh" },
  { code: "TH", name: "Thailand" },
  { code: "KH", name: "Cambodia" },
  { code: "LK", name: "Sri Lanka" },
  { code: "PK", name: "Pakistan" },
  { code: "MY", name: "Malaysia" },
  { code: "PH", name: "Philippines" },
  { code: "KR", name: "South Korea" },
  { code: "JP", name: "Japan" },
  { code: "VN", name: "Vietnam" },
  { code: "CA", name: "Canada" },
  { code: "NP", name: "Nepal" },
  { code: "QA", name: "Qatar" },
  { code: "MO", name: "Macau" },
];

// Resolves the best locale for a country code, constrained to the locales
// the current tenant actually supports, falling back to English (per
// product decision: unmapped/unsupported countries get English, not the
// tenant's own default locale).
export function localeForCountry(countryCode, supportedLocales, fallback = "en") {
  const mapped = countryCode ? COUNTRY_TO_LOCALE[countryCode] : null;
  if (mapped && supportedLocales.includes(mapped)) return mapped;
  if (supportedLocales.includes(fallback)) return fallback;
  return supportedLocales[0];
}

export function detectLocaleFromIp(ip, supportedLocales, fallback = "en") {
  const country = geoip.lookup(ip)?.country;
  return localeForCountry(country, supportedLocales, fallback);
}
