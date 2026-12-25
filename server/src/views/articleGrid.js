import { renderArticleCard } from "./articleCard.js";
import { pickAd, renderInContentAd } from "./ads.js";

// Grid of article cards with an in-content ad after every 4th card.
// `categoryOf(article)` -> { slug, name } for the card's category label.
export async function renderArticleGrid({ db, tenant, locale, base, ip, country, adsAllowed, labels, articles, categoryOf, adEvery = 4 }) {
  const cards = [];
  for (let i = 0; i < articles.length; i++) {
    const a = articles[i];
    const cat = categoryOf(a) || { slug: "", name: "" };
    cards.push(renderArticleCard({ locale, tenant, article: a, categoryName: cat.name, categorySlug: cat.slug, base }));
    if (adEvery && (i + 1) % adEvery === 0 && adsAllowed) {
      const ad = await pickAd(db, ip, "in_content", "banner_wide", country);
      cards.push(`<div class="sm:col-span-2 lg:col-span-3">${renderInContentAd(ad, locale, labels)}</div>`);
    }
  }
  return `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">${cards.join("")}</div>`;
}
