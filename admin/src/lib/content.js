export const locales = ["hy", "ru", "en"];

export const localeLabels = { hy: "Հայերեն", ru: "Русский", en: "English" };

export function emptyArticleImages() {
  return { cover: "", sections: ["", "", "", ""], items: [] };
}

export function emptyArticleContent() {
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
  return { hy: empty(), ru: empty(), en: empty(), images: emptyArticleImages() };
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
