// Labels for every locale any tenant might use (see server/src/tenants.js).
// Which ones actually render is driven by the current tenant's authState.locales.
export const localeLabels = {
  hy: "Հայերեն",
  ru: "Русский",
  en: "English",
  uz: "O'zbekcha",
  uk: "Українська",
  ky: "Кыргызча",
  tg: "Тоҷикӣ",
  az: "Azərbaycan",
  ro: "Română",
  be: "Беларуская",
  tr: "Türkçe",
  es: "Español",
  pt: "Português",
  id: "Bahasa Indonesia",
  bn: "বাংলা",
  th: "ไทย",
  km: "ភាសាខ្មែរ",
  si: "සිංහල",
  ur: "اردو",
  ms: "Bahasa Melayu",
  tl: "Filipino",
  ko: "한국어",
  ja: "日本語",
  vi: "Tiếng Việt",
  fr: "Français",
  ne: "नेपाली",
  ar: "العربية",
  zh: "中文",
};

// Mirrors COUNTRIES in server/src/lib/countryLocale.js — used to populate the
// Ad "Country" targeting select.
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

// Countries the ads can be whitelisted for (Settings -> Ad countries):
// every ad-targeting country plus Russia, India and the EU markets.
export const AD_COUNTRIES = [
  { code: "RU", name: "Russia" },
  { code: "IN", name: "India" },
  ...COUNTRIES,
  { code: "HU", name: "Hungary" },
  { code: "GR", name: "Greece" },
  { code: "IE", name: "Ireland" },
  { code: "IT", name: "Italy" },
  { code: "SK", name: "Slovakia" },
  { code: "SI", name: "Slovenia" },
  { code: "PL", name: "Poland" },
  { code: "RO", name: "Romania" },
  { code: "BG", name: "Bulgaria" },
  { code: "EE", name: "Estonia" },
  { code: "FI", name: "Finland" },
  { code: "HR", name: "Croatia" },
  { code: "CZ", name: "Czech Republic" },
  { code: "LV", name: "Latvia" },
  { code: "LU", name: "Luxembourg" },
];

// ISO alpha-2 code -> flag emoji (regional indicator symbols).
export function countryFlag(code) {
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 127397 + c.charCodeAt(0)));
}


export function emptyArticleImages() {
  return { cover: "", sections: ["", "", "", ""], items: [] };
}

export function emptyArticleContent(locales) {
  const empty = () => ({
    title: "",
    intro: "",
    sections: [
      { subtitle: "", text: "" },
      { subtitle: "", text: "" },
      { subtitle: "", text: "" },
      { subtitle: "", text: "" },
    ],
    items: [],
  });
  const content = { images: emptyArticleImages() };
  for (const l of locales) content[l] = empty();
  return content;
}

export function parseJson(raw, fallback) {
  if (raw == null) return fallback;
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
