// Language-specific URLs: every page exists once per language under a
// /<locale> prefix (/es, /es/article/<slug>, ...). A page's canonical URL is
// always its prefixed form, and hreflang links point at every language the
// page really has content in, so search engines can index each language.

export function localePath(locale, path = "") {
  return `/${locale}${path}`;
}

// `locales`: languages the page has real content in. x-default points at the
// English version (or the first available language when English is missing).
export function alternateLinks(siteUrl, path, locales) {
  if (!locales || locales.length === 0) return [];
  const links = locales.map((l) => ({ hreflang: l, href: `${siteUrl}${localePath(l, path)}` }));
  const def = locales.includes("en") ? "en" : locales[0];
  links.push({ hreflang: "x-default", href: `${siteUrl}${localePath(def, path)}` });
  return links;
}
