// Labels for every locale any tenant might use (see server/src/tenants.js).
// Which ones actually render is driven by the current tenant's authState.locales.
export const localeLabels = { hy: "Հայերեն", ru: "Русский", en: "English", kk: "Қазақша" };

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
