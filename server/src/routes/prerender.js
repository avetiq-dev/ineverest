import { Router } from "express";

export const prerenderRouter = Router();

const SITE_NAME = "InEverest";

// Mirrors the seo_* strings in web/src/i18n/index.js. Kept separate because
// social-preview bots never execute the SPA's JS, so these are rendered here
// as plain server-side HTML instead.
const SEO_STRINGS = {
  hy: {
    homeTitle: "InEverest — Հոդվածներ ֆինանսների, տեխնոլոգիայի, առողջության և այլ թեմաներով",
    homeDescription:
      "InEverest-ում կարդացեք օգտակար և հետաքրքիր հոդվածներ ֆինանսների, տեխնոլոգիայի, առողջության, ճամփորդությունների և այլ թեմաներով։",
    privacyTitle: "Գաղտնիության քաղաքականություն",
    privacyDescription:
      "InEverest-ի գաղտնիության քաղաքականությունը՝ տվյալների հավաքագրման, cookie-ների և օգտատերերի իրավունքների մասին։",
    categoryDescription: (name) => `Կարդացեք «${name}» կատեգորիայի հոդվածները InEverest կայքում։`,
  },
  ru: {
    homeTitle: "InEverest — статьи о финансах, технологиях, здоровье и не только",
    homeDescription:
      "Читайте полезные и интересные статьи о финансах, технологиях, здоровье, путешествиях и других темах на InEverest.",
    privacyTitle: "Политика конфиденциальности",
    privacyDescription:
      "Политика конфиденциальности InEverest: какие данные мы собираем, как используем cookie-файлы и какие права есть у пользователей.",
    categoryDescription: (name) => `Статьи в категории «${name}» на InEverest.`,
  },
  en: {
    homeTitle: "InEverest — Articles on Finance, Technology, Health & More",
    homeDescription: "Read helpful and engaging articles on finance, technology, health, travel, and more on InEverest.",
    privacyTitle: "Privacy Policy",
    privacyDescription: "InEverest's Privacy Policy: what data we collect, how we use cookies, and your rights as a user.",
    categoryDescription: (name) => `Browse articles in the "${name}" category on InEverest.`,
  },
  // TODO: machine-translated placeholder copied from ru, pending a real kk translation.
  kk: {
    homeTitle: "InEverest — статьи о финансах, технологиях, здоровье и не только",
    homeDescription:
      "Читайте полезные и интересные статьи о финансах, технологиях, здоровье, путешествиях и других темах на InEverest.",
    privacyTitle: "Политика конфиденциальности",
    privacyDescription:
      "Политика конфиденциальности InEverest: какие данные мы собираем, как используем cookie-файлы и какие права есть у пользователей.",
    categoryDescription: (name) => `Статьи в категории «${name}» на InEverest.`,
  },
};

function truncate(str, maxLen = 200) {
  const clean = String(str ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, clean.lastIndexOf(" ", maxLen))}…`;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderHead({ siteUrl, locales, locale, title, description, path, image, type = "website", jsonLd }) {
  const canonical = `${siteUrl}/${locale}${path}`;
  const alternates = locales
    .map((l) => `    <link rel="alternate" hreflang="${l}" href="${siteUrl}/${l}${path}" />`)
    .join("\n");

  return `<!doctype html>
<html lang="${locale}">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(title)} | ${SITE_NAME}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${canonical}" />
${alternates}
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:type" content="${type}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${canonical}" />
${image ? `    <meta property="og:image" content="${escapeHtml(image)}" />\n` : ""}    <meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
${image ? `    <meta name="twitter:image" content="${escapeHtml(image)}" />\n` : ""}${jsonLd ? `    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>\n` : ""}    <meta http-equiv="refresh" content="0; url=${canonical}" />
  </head>
  <body></body>
</html>`;
}

prerenderRouter.get("/prerender/*", async (req, res) => {
  const { locales, defaultLocale, siteUrl } = req.tenant;
  const segments = (req.params[0] || "").split("/").filter(Boolean);
  const locale = locales.includes(segments[0]) ? segments[0] : defaultLocale;
  const rest = segments.slice(1);
  const strings = SEO_STRINGS[locale] ?? SEO_STRINGS[defaultLocale];
  const head = (opts) => renderHead({ siteUrl, locales, locale, ...opts });

  try {
    if (rest[0] === "privacy") {
      res.send(head({ title: strings.privacyTitle, description: strings.privacyDescription, path: "/privacy" }));
      return;
    }

    if (rest[0] === "category" && rest[1]) {
      const slug = rest[1];
      const [rows] = await req.db.query("SELECT translations FROM Category WHERE slug = ? LIMIT 1", [slug]);
      const translations = rows[0]?.translations;
      const name = translations?.[locale]?.name ?? translations?.[defaultLocale]?.name ?? slug;
      res.send(head({ title: name, description: strings.categoryDescription(name), path: `/category/${slug}` }));
      return;
    }

    if (rest[0] === "article" && rest[1]) {
      const slug = rest[1];
      const [rows] = await req.db.query(
        "SELECT content, showImages, createdAt FROM Article WHERE slug = ? AND published = 1 LIMIT 1",
        [slug]
      );
      const row = rows[0];
      if (!row) {
        res.status(404).send(head({ title: strings.homeTitle, description: strings.homeDescription, path: "" }));
        return;
      }
      const loc = row.content[locale] ?? row.content[defaultLocale];
      const image = row.showImages ? row.content.images?.cover : null;
      res.send(
        head({
          title: loc.title,
          description: truncate(loc.intro),
          path: `/article/${slug}`,
          image: image ? `${siteUrl}${image}` : null,
          type: "article",
          jsonLd: {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: loc.title,
            description: loc.intro,
            image: image ? [`${siteUrl}${image}`] : undefined,
            datePublished: row.createdAt,
            mainEntityOfPage: `${siteUrl}/${locale}/article/${slug}`,
            author: { "@type": "Organization", name: SITE_NAME },
            publisher: { "@type": "Organization", name: SITE_NAME },
          },
        })
      );
      return;
    }

    // Home, or any unrecognized path: fall back to generic site meta.
    res.send(head({ title: strings.homeTitle, description: strings.homeDescription, path: "" }));
  } catch (err) {
    console.error(err);
    res.status(500).send(head({ title: strings.homeTitle, description: strings.homeDescription, path: "" }));
  }
});
