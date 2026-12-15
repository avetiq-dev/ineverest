import { unref, watchEffect } from "vue";
import { useRoute } from "vue-router";
import { locales } from "../i18n";

export const SITE_URL = "https://ineverest.net";
export const SITE_NAME = "InEverest";

export function truncate(str, maxLen = 200) {
  const clean = String(str ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, clean.lastIndexOf(" ", maxLen))}…`;
}

function upsertMeta(attr, key, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function removeMeta(attr, key) {
  document.head.querySelector(`meta[${attr}="${key}"]`)?.remove();
}

function upsertLink(rel, href, extraAttrs = {}) {
  const selector = Object.entries(extraAttrs).reduce(
    (sel, [k, v]) => `${sel}[${k}="${v}"]`,
    `link[rel="${rel}"]`
  );
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    Object.entries(extraAttrs).forEach(([k, v]) => el.setAttribute(k, v));
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
  return el;
}

function clearAlternates() {
  document.head.querySelectorAll('link[rel="alternate"][data-seo]').forEach((el) => el.remove());
}

function upsertJsonLd(data) {
  let el = document.head.querySelector('script[type="application/ld+json"][data-seo]');
  if (!data) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("script");
    el.type = "application/ld+json";
    el.setAttribute("data-seo", "true");
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

/**
 * Reactively manages per-page <title>, meta tags, canonical/hreflang links,
 * and JSON-LD structured data. Accepts plain values, refs, or getter
 * functions for each option so callers can pass `computed()` results.
 */
export function useSeoMeta(options) {
  const route = useRoute();

  watchEffect(() => {
    const locale = route.params.locale;
    const title = unref(typeof options.title === "function" ? options.title() : options.title);
    const description = unref(
      typeof options.description === "function" ? options.description() : options.description
    );
    const path = unref(typeof options.path === "function" ? options.path() : options.path) || "";
    const image = unref(typeof options.image === "function" ? options.image() : options.image);
    const type = unref(typeof options.type === "function" ? options.type() : options.type) || "website";
    const noindex = unref(typeof options.noindex === "function" ? options.noindex() : options.noindex);
    const jsonLd = unref(typeof options.jsonLd === "function" ? options.jsonLd() : options.jsonLd);

    document.documentElement.setAttribute("lang", locale);
    document.title = title ? `${title} | ${SITE_NAME}` : SITE_NAME;

    upsertMeta("name", "description", description);
    upsertMeta("name", "robots", noindex ? "noindex, nofollow" : "index, follow");

    upsertMeta("property", "og:site_name", SITE_NAME);
    upsertMeta("property", "og:type", type);
    upsertMeta("property", "og:title", title || SITE_NAME);
    upsertMeta("property", "og:description", description);
    const absoluteImage = image ? (image.startsWith("http") ? image : `${SITE_URL}${image}`) : null;

    upsertMeta("property", "og:url", `${SITE_URL}/${locale}${path}`);
    if (absoluteImage) upsertMeta("property", "og:image", absoluteImage);
    else removeMeta("property", "og:image");

    upsertMeta("name", "twitter:card", absoluteImage ? "summary_large_image" : "summary");
    upsertMeta("name", "twitter:title", title || SITE_NAME);
    upsertMeta("name", "twitter:description", description);
    if (absoluteImage) upsertMeta("name", "twitter:image", absoluteImage);
    else removeMeta("name", "twitter:image");

    upsertLink("canonical", `${SITE_URL}/${locale}${path}`);

    clearAlternates();
    locales.forEach((l) => {
      const el = upsertLink("alternate", `${SITE_URL}/${l}${path}`, { hreflang: l });
      el.setAttribute("data-seo", "true");
    });
    const defaultEl = upsertLink("alternate", `${SITE_URL}/${locale}${path}`, { hreflang: "x-default" });
    defaultEl.setAttribute("data-seo", "true");

    upsertJsonLd(jsonLd);
  });
}
