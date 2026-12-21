import { isBlacklistedIp } from "../lib/geo.js";
import { adHref, escapeHtml } from "./util.js";

// Applies a per-locale imageUrl/partnerUrl override (see Ad.translations) on
// top of the ad's defaults, if one exists for the given locale. Mirrors
// routes/public.js's applyLocaleOverride.
export function applyLocaleOverride(ad, locale) {
  if (!ad) return ad;
  const override = ad.translations?.[locale];
  if (!override) return ad;
  return {
    ...ad,
    imageUrl: override.imageUrl || ad.imageUrl,
    partnerUrl: override.partnerUrl || ad.partnerUrl,
  };
}

// Picks the ad to show for a placement, mirroring routes/public.js's GET
// /ads: blacklisted visitors get the fixed placeholder ad (or nothing, for
// "rewarded"); otherwise prefer an ad targeted at the active locale, then
// English, then locale-agnostic rows.
export async function pickAd(db, ip, placement, aspectRatio, locale) {
  if (await isBlacklistedIp(db, ip)) {
    if (placement === "rewarded") return null;
    const [rows] = await db.query("SELECT * FROM Ad WHERE id = 'blocked-ip-placeholder' AND active = 1 LIMIT 1");
    if (rows[0]) return applyLocaleOverride(rows[0], locale);
  }

  let sql = "SELECT * FROM Ad WHERE placement = ? AND active = 1";
  const params = [placement];
  if (aspectRatio) {
    sql += " AND aspectRatio = ?";
    params.push(aspectRatio);
  }

  if (locale) {
    const [targeted] = await db.query(`${sql} AND locale = ? ORDER BY RAND() LIMIT 1`, [...params, locale]);
    if (targeted[0]) return applyLocaleOverride(targeted[0], locale);
  }

  if (locale && locale !== "en") {
    const [english] = await db.query(`${sql} AND locale = ? ORDER BY RAND() LIMIT 1`, [...params, "en"]);
    if (english[0]) return applyLocaleOverride(english[0], locale);
  }

  sql += " AND locale IS NULL ORDER BY RAND() LIMIT 1";
  const [rows] = await db.query(sql, params);
  return applyLocaleOverride(rows[0], locale) ?? null;
}

// In-content ad (AdSlot.vue): real ad if one was picked, otherwise a dashed
// placeholder box - both server-rendered, no client fetch.
export function renderInContentAd(ad, locale, labels) {
  const sizeClasses = "w-full aspect-[768/192] max-h-48";
  if (ad) {
    const href = adHref(ad.id, locale);
    return `
      <div class="flex flex-col gap-1">
        <span class="self-start text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">${escapeHtml(labels.ad_placeholder)}</span>
        <a href="${escapeHtml(href)}" onclick="return handleAdClick(event, this.href)" class="block" rel="sponsored noopener noreferrer" target="_blank">
          <img src="${escapeHtml(ad.imageUrl)}" alt="" onerror="this.closest('[data-adslot]').style.display='none'" class="${sizeClasses} rounded-lg bg-slate-100 object-contain hover:opacity-90 transition-opacity" />
        </a>
      </div>`;
  }
  return `
    <div data-adslot class="flex flex-col gap-1">
      <span class="self-start text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">${escapeHtml(labels.ad_placeholder)}</span>
      <div class="${sizeClasses} flex flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500">
        <span class="text-[11px]">${escapeHtml(labels.ad_placeholder_sub)}</span>
      </div>
    </div>`;
}

const FIXED_CONFIG = {
  top_anchor: {
    wrapperClassName:
      "fixed top-0 inset-x-0 z-40 h-24 flex justify-center items-center bg-white/95 backdrop-blur-sm border-b border-slate-200 px-2",
    imgClassName: "h-24 w-auto max-w-full object-contain rounded-sm",
    labelStyle: "badge",
  },
  bottom_anchor: {
    wrapperClassName:
      "fixed bottom-0 inset-x-0 z-40 h-24 flex justify-center items-center bg-white/95 backdrop-blur-sm border-t border-slate-200 px-2",
    imgClassName: "h-24 w-auto max-w-full object-contain rounded-sm",
    labelStyle: "badge",
  },
  left_sidebar: {
    wrapperClassName: "hidden xl:block fixed left-4 top-1/2 -translate-y-1/2 z-20 w-40",
    imgClassName: "w-full h-auto object-cover rounded-lg shadow-lg",
    labelStyle: "above",
  },
  right_sidebar: {
    wrapperClassName: "hidden xl:block fixed right-4 top-1/2 -translate-y-1/2 z-20 w-40",
    imgClassName: "w-full h-auto object-cover rounded-lg shadow-lg",
    labelStyle: "above",
  },
};

// Fixed-position ad (FixedAdSlot.vue + DismissibleAd.vue): the (x) dismiss
// button is a pure CSS checkbox-hack (no JS needed) - checking it hides the
// ad via a sibling selector. top_anchor's dismiss also collapses the header's
// reserved offset, handled by a second checkbox-driven CSS rule in layout.js.
export function renderFixedAd(placement, ad, locale, labels) {
  if (!ad) return "";
  const cfg = FIXED_CONFIG[placement];
  const href = adHref(ad.id, locale);
  const checkboxId = `dismiss-${placement}`;
  const label =
    cfg.labelStyle === "badge"
      ? `<span class="absolute top-1 left-1 z-10 px-1.5 py-0.5 rounded bg-slate-900/70 text-white text-[9px] font-semibold uppercase tracking-widest">${escapeHtml(labels.ad_placeholder)}</span>`
      : "";
  const aboveLabel =
    cfg.labelStyle === "above"
      ? `<span class="self-start text-[10px] font-semibold uppercase tracking-widest text-slate-400">${escapeHtml(labels.ad_placeholder)}</span>`
      : "";
  return `
    <input type="checkbox" id="${checkboxId}" class="hidden" />
    <div id="${placement}-wrap" class="${cfg.wrapperClassName}" data-fixed-ad="${placement}">
      <div class="relative inline-flex flex-col gap-1">
        ${aboveLabel}
        <div class="relative inline-block">
          <label for="${checkboxId}" aria-label="${escapeHtml(labels.ad_close)}" class="absolute -top-2 -right-2 z-10 flex items-center justify-center w-5 h-5 rounded-full bg-slate-800 text-white text-xs leading-none shadow hover:bg-slate-700 cursor-pointer">&times;</label>
          ${label}
          <a href="${escapeHtml(href)}" onclick="return handleAdClick(event, this.href)" rel="sponsored noopener noreferrer" target="_blank" class="block">
            <img src="${escapeHtml(ad.imageUrl)}" alt="" onerror="document.getElementById('${placement}-wrap').style.display='none'" class="${cfg.imgClassName}" />
          </a>
        </div>
      </div>
    </div>`;
}
