// Fallback values used until loadSiteConfig() resolves (or if /api/site-config
// is unreachable). The real values are tenant-specific, served by the API
// based on the request's Host header — see server/src/tenants.js.
export const locales = ["hy", "ru", "en"];
export let defaultLocale = "hy";
export let siteUrl = "https://ineverest.net";

const SAVED_LOCALE_KEY = "locale";

export async function loadSiteConfig() {
  try {
    const res = await fetch("/api/site-config", { credentials: "include" });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.locales) && data.locales.length) {
      locales.length = 0;
      locales.push(...data.locales);
    }
    if (data.defaultLocale) defaultLocale = data.defaultLocale;
    if (data.siteUrl) siteUrl = data.siteUrl;
  } catch {
    // keep the fallback locales/defaultLocale/siteUrl above
  }
}

export function isLocale(value) {
  return locales.includes(value);
}

export function getSavedLocale() {
  try {
    const saved = localStorage.getItem(SAVED_LOCALE_KEY);
    return isLocale(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function saveLocale(locale) {
  try {
    if (isLocale(locale)) localStorage.setItem(SAVED_LOCALE_KEY, locale);
  } catch {
    // ignore (e.g. private browsing storage restrictions)
  }
}

export function getPreferredLocale() {
  return getSavedLocale() || defaultLocale;
}

const dictionaries = {
  hy: {
    siteName: "InEverest",
    nav_home: "Գլխավոր",
    nav_categories: "Կատեգորիաներ",
    nav_privacy: "Գաղտնիության քաղաքականություն",
    footer_rights: "Բոլոր իրավունքները պաշտպանված են։",
    footer_privacy: "Գաղտնիության քաղաքականություն",
    read_more: "Կարդալ ավելին",
    all_categories: "Բոլոր կատեգորիաները",
    category: "Կատեգորիա",
    published_on: "Հրապարակվել է՝",
    ad_placeholder: "Գովազդ",
    ad_placeholder_sub: "Գովազդային տեղ (շուտով)",
    ad_close: "Փակել",
    go_inapp_title: "Բացեք բրաուզերում",
    go_inapp_text: "Դուք գտնվում եք Facebook-ի ներքին բրաուզերում։ Գործընկերոջ կայք անցնելու համար բացեք այս հղումը ձեր բրաուզերում։",
    go_open_browser: "Բացել բրաուզերում",
    go_copy_link: "Պատճենել հղումը",
    go_copied: "Հղումը պատճենված է",
    go_inapp_hint_ios: "Կամ սեղմեք «•••» վերևի աջ անկյունում և ընտրեք «Բացել արտաքին բրաուզերում»։",
    go_inapp_hint_android: "Կամ սեղմեք «⋮» վերևի աջ անկյունում և ընտրեք «Բացել բրաուզերում»։",
    go_redirect_title: "Անցում գործընկերոջ կայք",
    go_redirect_text: "Դուք կուղղորդվեք գործընկերոջ կայք {s} վայրկյանից։",
    go_continue: "Շարունակել հիմա",
    go_back: "Վերադառնալ կայք",
    no_articles: "Հոդվածներ չեն գտնվել։",
    back_home: "Վերադառնալ գլխավոր էջ",
    admin_login: "Մուտք ադմինի համար",
    username: "Օգտանուն",
    password: "Գաղտնաբառ",
    login: "Մուտք",
    privacy_title: "Գաղտնիության քաղաքականություն",
    gift_ideas: "Նվերների ցանկ",
    seo_home_title: "InEverest — Հոդվածներ ֆինանսների, տեխնոլոգիայի, առողջության և այլ թեմաներով",
    seo_home_description:
      "InEverest-ում կարդացեք օգտակար և հետաքրքիր հոդվածներ ֆինանսների, տեխնոլոգիայի, առողջության, ճամփորդությունների և այլ թեմաներով։",
    seo_category_description: "Կարդացեք «{category}» կատեգորիայի հոդվածները InEverest կայքում։",
    seo_privacy_description:
      "InEverest-ի գաղտնիության քաղաքականությունը՝ տվյալների հավաքագրման, cookie-ների և օգտատերերի իրավունքների մասին։",
    share_label: "Կիսվել՝",
    share_copy_link: "Պատճենել հղումը",
    share_copied: "Պատճենված է",
  },
  ru: {
    siteName: "InEverest",
    nav_home: "Главная",
    nav_categories: "Категории",
    nav_privacy: "Политика конфиденциальности",
    footer_rights: "Все права защищены.",
    footer_privacy: "Политика конфиденциальности",
    read_more: "Читать далее",
    all_categories: "Все категории",
    category: "Категория",
    published_on: "Опубликовано:",
    ad_placeholder: "Реклама",
    ad_placeholder_sub: "Рекламное место (скоро)",
    ad_close: "Закрыть",
    go_inapp_title: "Откройте в браузере",
    go_inapp_text: "Вы находитесь во встроенном браузере Facebook. Чтобы перейти на сайт партнёра, откройте эту ссылку в своём браузере.",
    go_open_browser: "Открыть в браузере",
    go_copy_link: "Скопировать ссылку",
    go_copied: "Ссылка скопирована",
    go_inapp_hint_ios: "Или нажмите «•••» в правом верхнем углу и выберите «Открыть во внешнем браузере».",
    go_inapp_hint_android: "Или нажмите «⋮» в правом верхнем углу и выберите «Открыть в браузере».",
    go_redirect_title: "Переход на сайт партнёра",
    go_redirect_text: "Вы будете перенаправлены на сайт партнёра через {s} сек.",
    go_continue: "Перейти сейчас",
    go_back: "Вернуться на сайт",
    no_articles: "Статьи не найдены.",
    back_home: "Вернуться на главную",
    admin_login: "Вход в админ-панель",
    username: "Имя пользователя",
    password: "Пароль",
    login: "Войти",
    privacy_title: "Политика конфиденциальности",
    gift_ideas: "Список подарков",
    seo_home_title: "InEverest — статьи о финансах, технологиях, здоровье и не только",
    seo_home_description:
      "Читайте полезные и интересные статьи о финансах, технологиях, здоровье, путешествиях и других темах на InEverest.",
    seo_category_description: "Статьи в категории «{category}» на InEverest.",
    seo_privacy_description:
      "Политика конфиденциальности InEverest: какие данные мы собираем, как используем cookie-файлы и какие права есть у пользователей.",
    share_label: "Поделиться:",
    share_copy_link: "Скопировать ссылку",
    share_copied: "Скопировано",
  },
  en: {
    siteName: "InEverest",
    nav_home: "Home",
    nav_categories: "Categories",
    nav_privacy: "Privacy Policy",
    footer_rights: "All rights reserved.",
    footer_privacy: "Privacy Policy",
    read_more: "Read more",
    all_categories: "All categories",
    category: "Category",
    published_on: "Published on:",
    ad_placeholder: "Advertisement",
    ad_placeholder_sub: "Ad space (coming soon)",
    ad_close: "Close",
    go_inapp_title: "Open in your browser",
    go_inapp_text: "You're viewing this inside Facebook's built-in browser. To continue to our partner's site, open this link in your browser.",
    go_open_browser: "Open in browser",
    go_copy_link: "Copy link",
    go_copied: "Link copied",
    go_inapp_hint_ios: "Or tap \"•••\" in the top-right corner and choose \"Open in external browser\".",
    go_inapp_hint_android: "Or tap \"⋮\" in the top-right corner and choose \"Open in browser\".",
    go_redirect_title: "Continuing to our partner",
    go_redirect_text: "You'll be redirected to our partner's site in {s} seconds.",
    go_continue: "Continue now",
    go_back: "Back to the site",
    no_articles: "No articles found.",
    back_home: "Back to home",
    admin_login: "Admin login",
    username: "Username",
    password: "Password",
    login: "Log in",
    privacy_title: "Privacy Policy",
    gift_ideas: "Gift Ideas",
    seo_home_title: "InEverest — Articles on Finance, Technology, Health & More",
    seo_home_description:
      "Read helpful and engaging articles on finance, technology, health, travel, and more on InEverest.",
    seo_category_description: "Browse articles in the “{category}” category on InEverest.",
    seo_privacy_description:
      "InEverest's Privacy Policy: what data we collect, how we use cookies, and your rights as a user.",
    share_label: "Share:",
    share_copy_link: "Copy link",
    share_copied: "Copied",
  },
  // TODO: machine-translated placeholder copied from ru, pending a real kk translation.
  kk: {
    siteName: "InEverest",
    nav_home: "Главная",
    nav_categories: "Категории",
    nav_privacy: "Политика конфиденциальности",
    footer_rights: "Все права защищены.",
    footer_privacy: "Политика конфиденциальности",
    read_more: "Читать далее",
    all_categories: "Все категории",
    category: "Категория",
    published_on: "Опубликовано:",
    ad_placeholder: "Реклама",
    ad_placeholder_sub: "Рекламное место (скоро)",
    ad_close: "Закрыть",
    go_inapp_title: "Откройте в браузере",
    go_inapp_text: "Вы находитесь во встроенном браузере Facebook. Чтобы перейти на сайт партнёра, откройте эту ссылку в своём браузере.",
    go_open_browser: "Открыть в браузере",
    go_copy_link: "Скопировать ссылку",
    go_copied: "Ссылка скопирована",
    go_inapp_hint_ios: "Или нажмите «•••» в правом верхнем углу и выберите «Открыть во внешнем браузере».",
    go_inapp_hint_android: "Или нажмите «⋮» в правом верхнем углу и выберите «Открыть в браузере».",
    go_redirect_title: "Переход на сайт партнёра",
    go_redirect_text: "Вы будете перенаправлены на сайт партнёра через {s} сек.",
    go_continue: "Перейти сейчас",
    go_back: "Вернуться на сайт",
    no_articles: "Статьи не найдены.",
    back_home: "Вернуться на главную",
    admin_login: "Вход в админ-панель",
    username: "Имя пользователя",
    password: "Пароль",
    login: "Войти",
    privacy_title: "Политика конфиденциальности",
    gift_ideas: "Список подарков",
    seo_home_title: "InEverest — статьи о финансах, технологиях, здоровье и не только",
    seo_home_description:
      "Читайте полезные и интересные статьи о финансах, технологиях, здоровье, путешествиях и других темах на InEverest.",
    seo_category_description: "Статьи в категории «{category}» на InEverest.",
    seo_privacy_description:
      "Политика конфиденциальности InEverest: какие данные мы собираем, как используем cookie-файлы и какие права есть у пользователей.",
    share_label: "Поделиться:",
    share_copy_link: "Скопировать ссылку",
    share_copied: "Скопировано",
  },
};

export function t(locale, key) {
  return dictionaries[locale]?.[key] ?? dictionaries[defaultLocale][key] ?? key;
}

export function getDictionary(locale) {
  return dictionaries[locale] ?? dictionaries[defaultLocale];
}

export const privacyContent = {
  hy: {
    title: "Գաղտնիության քաղաքականություն",
    updated: "Վերջին թարմացումը՝ 2026 թվականի դեկտեմբեր",
    intro:
      "InEverest-ը («մենք», «մեր») հարգում է ձեր գաղտնիությունը։ Այս փաստաթուղթը բացատրում է, թե ինչ տվյալներ ենք հավաքում կայքն այցելելիս, ինչպես ենք դրանք օգտագործում և ինչ իրավունքներ ունեք դուք՝ որպես օգտատեր։",
    sections: [
      {
        heading: "1. Ինչ տվյալներ ենք հավաքում",
        body: [
          "Կայքն այցելելիս ավտոմատ կերպով հավաքվում են տեխնիկական տվյալներ՝ IP հասցե, բրաուզերի և օպերացիոն համակարգի տեսակ, սարքի տիպ, մոտավոր աշխարհագրական դիրքը (երկիր), դիտված էջերը, հղող կայքը (referrer) և այցի ամսաթիվ/ժամանակը։",
          "Մենք չենք հավաքում անուններ, էլ. փոստի հասցեներ կամ այլ ուղղակիորեն նույնականացնող տվյալներ, քանի դեռ դուք ինքներդ չեք տրամադրում դրանք մեզ (օրինակ՝ կապի ձևի միջոցով)։",
        ],
      },
      {
        heading: "2. Cookie-ների օգտագործումը",
        body: [
          "Կայքն օգտագործում է անհրաժեշտ cookie-ներ՝ եզակի այցելուներին տարբերակելու և այցելությունների վիճակագրությունը ճշգրիտ հաշվարկելու համար։",
          "Այս cookie-ները չեն պարունակում անձնական տվյալներ և չեն օգտագործվում կայքերի միջև հետևման (cross-site tracking) կամ գովազդային պրոֆիլավորման նպատակով։ Ձեր բրաուզերի կարգավորումներում դուք կարող եք ցանկացած պահի արգելափակել կամ ջնջել cookie-ները։",
        ],
      },
      {
        heading: "3. Ինչպես ենք օգտագործում տվյալները",
        body: [
          "Հավաքված տվյալներն օգտագործվում են բացառապես վիճակագրական և վերլուծական նպատակներով՝ հասկանալու համար, թե ինչպես է օգտագործվում կայքը, բարելավելու բովանդակությունը և օգտատիրոջ փորձը, ինչպես նաև հայտնաբերելու տեխնիկական խնդիրները։",
          "Մենք տվյալները չենք օգտագործում ձեզ անհատապես նույնականացնելու կամ ուղղակի մարքեթինգային նամակներ ուղարկելու համար։",
        ],
      },
      {
        heading: "4. Գովազդ և գործընկեր հղումներ",
        body: [
          "Կայքում տեղադրված են գովազդային բլոկներ և հղումներ, որոնք կարող են ուղղորդել գործընկեր կայքեր։ Այդպիսի հղումների վրա սեղմելիս կարող է գրանցվել սեղմման փաստը (ոչ անձնական տվյալ)՝ գովազդի արդյունավետությունը չափելու նպատակով։",
          "Ներկայումս մենք չենք օգտագործում երրորդ կողմի գովազդային ցանցեր (օրինակ՝ Google Ads, Meta Audience Network)։ Եթե ապագայում դա փոխվի, այս քաղաքականությունը կթարմացվի՝ նախքան փոփոխության ուժի մեջ մտնելը։",
        ],
      },
      {
        heading: "5. Տվյալների փոխանցում երրորդ անձանց",
        body: [
          "Մենք չենք վաճառում և չենք փոխանցում ձեր տվյալները երրորդ անձանց՝ բացառությամբ այն դեպքերի, երբ դա պահանջվում է օրենքով, կամ անհրաժեշտ է կայքի տեխնիկական սպասարկման համար (օրինակ՝ հոսթինգ և վերլուծական ծառայություններ մատուցող գործընկերներ, ովքեր պարտավոր են պահպանել տվյալների գաղտնիությունը)։",
        ],
      },
      {
        heading: "6. Տվյալների պահպանման ժամկետը",
        body: [
          "Այցելությունների և սեղմումների վիճակագրական տվյալները պահվում են ողջամիտ ժամանակահատված՝ միայն վերլուծության նպատակով, որից հետո կարող են ագրեգացվել կամ ջնջվել։",
        ],
      },
      {
        heading: "7. Ձեր իրավունքները",
        body: [
          "Դուք իրավունք ունեք ցանկացած պահի արգելափակել cookie-ները ձեր բրաուզերի կարգավորումներից, հարցում ուղարկել՝ պարզելու, թե ինչ տվյալներ ենք մենք կապել ձեր հետ, և կապվել մեզ հետ՝ ցանկացած հարցի դեպքում։",
        ],
      },
      {
        heading: "8. Երեխաների գաղտնիություն",
        body: [
          "Կայքը նախատեսված չէ 16 տարեկանից ցածր երեխաների համար, և մենք գիտակցաբար չենք հավաքում նրանց վերաբերող տվյալներ։",
        ],
      },
      {
        heading: "9. Քաղաքականության փոփոխություններ",
        body: [
          "Մենք կարող ենք ժամանակ առ ժամանակ թարմացնել այս քաղաքականությունը։ Փոփոխությունների դեպքում այս էջում կթարմացվի «Վերջին թարմացում» ամսաթիվը։",
        ],
      },
      {
        heading: "10. Կապ մեզ հետ",
        body: ["Գաղտնիության հետ կապված հարցերի դեպքում կարող եք կապվել մեզ հետ կայքում նշված կոնտակտային եղանակներով։"],
      },
    ],
  },
  ru: {
    title: "Политика конфиденциальности",
    updated: "Последнее обновление: декабрь 2026",
    intro:
      "InEverest («мы», «наш сайт») уважает вашу конфиденциальность. В этом документе объясняется, какие данные мы собираем при посещении сайта, как мы их используем и какие права есть у вас как у пользователя.",
    sections: [
      {
        heading: "1. Какие данные мы собираем",
        body: [
          "При посещении сайта автоматически собираются технические данные: IP-адрес, тип браузера и операционной системы, тип устройства, примерное географическое положение (страна), просмотренные страницы, сайт-источник перехода (referrer) и дата/время визита.",
          "Мы не собираем имена, адреса электронной почты или иные напрямую идентифицирующие данные, если вы сами не предоставляете их нам (например, через форму связи).",
        ],
      },
      {
        heading: "2. Использование cookie-файлов",
        body: [
          "Сайт использует необходимые cookie-файлы для различения уникальных посетителей и точного подсчёта статистики посещений.",
          "Эти cookie не содержат персональных данных и не используются для отслеживания между сайтами (cross-site tracking) или рекламного профилирования. Вы можете в любой момент заблокировать или удалить cookie в настройках своего браузера.",
        ],
      },
      {
        heading: "3. Как мы используем данные",
        body: [
          "Собранные данные используются исключительно в статистических и аналитических целях: чтобы понимать, как используется сайт, улучшать контент и пользовательский опыт, а также выявлять технические проблемы.",
          "Мы не используем эти данные для вашей персональной идентификации или для отправки прямых маркетинговых рассылок.",
        ],
      },
      {
        heading: "4. Реклама и партнёрские ссылки",
        body: [
          "На сайте размещены рекламные блоки и ссылки, которые могут вести на сайты партнёров. При переходе по таким ссылкам может фиксироваться сам факт клика (без персональных данных) — для оценки эффективности рекламы.",
          "В настоящее время мы не используем сторонние рекламные сети (например, Google Ads, Meta Audience Network). Если это изменится в будущем, данная политика будет обновлена до вступления изменений в силу.",
        ],
      },
      {
        heading: "5. Передача данных третьим лицам",
        body: [
          "Мы не продаём и не передаём ваши данные третьим лицам, за исключением случаев, когда это требуется по закону или необходимо для технического обслуживания сайта (например, партнёры по хостингу и аналитике, обязанные соблюдать конфиденциальность данных).",
        ],
      },
      {
        heading: "6. Срок хранения данных",
        body: [
          "Статистические данные о посещениях и кликах хранятся в течение разумного периода исключительно для целей анализа, после чего могут агрегироваться или удаляться.",
        ],
      },
      {
        heading: "7. Ваши права",
        body: [
          "Вы вправе в любой момент заблокировать cookie в настройках браузера, запросить информацию о том, какие данные связаны с вами, и обратиться к нам с любым вопросом.",
        ],
      },
      {
        heading: "8. Конфиденциальность несовершеннолетних",
        body: ["Сайт не предназначен для детей младше 16 лет, и мы сознательно не собираем данные о них."],
      },
      {
        heading: "9. Изменения в политике",
        body: [
          "Мы можем периодически обновлять данную политику. При внесении изменений дата «Последнее обновление» на этой странице будет актуализирована.",
        ],
      },
      {
        heading: "10. Связаться с нами",
        body: ["По вопросам, связанным с конфиденциальностью, вы можете связаться с нами через контакты, указанные на сайте."],
      },
    ],
  },
  en: {
    title: "Privacy Policy",
    updated: "Last updated: December 2026",
    intro:
      "InEverest (“we”, “our”) respects your privacy. This document explains what data we collect when you visit the site, how we use it, and what rights you have as a user.",
    sections: [
      {
        heading: "1. What Data We Collect",
        body: [
          "When you visit the site, we automatically collect technical data: IP address, browser and operating system type, device type, approximate geographic location (country), pages viewed, referring site, and the date/time of your visit.",
          "We do not collect names, email addresses, or other directly identifying information unless you choose to provide them to us (for example, through a contact form).",
        ],
      },
      {
        heading: "2. Use of Cookies",
        body: [
          "The site uses essential cookies to distinguish unique visitors and accurately calculate visit statistics.",
          "These cookies do not contain personal data and are not used for cross-site tracking or advertising profiling. You can block or delete cookies at any time through your browser settings.",
        ],
      },
      {
        heading: "3. How We Use Data",
        body: [
          "The data we collect is used solely for statistical and analytical purposes: to understand how the site is used, improve content and user experience, and identify technical issues.",
          "We do not use this data to personally identify you or to send you direct marketing communications.",
        ],
      },
      {
        heading: "4. Advertising and Partner Links",
        body: [
          "The site displays ad placements and links that may lead to partner websites. Clicking such links may record the fact of the click itself (no personal data) in order to measure advertising effectiveness.",
          "We do not currently use third-party advertising networks (e.g., Google Ads, Meta Audience Network). Should this change in the future, this policy will be updated before the change takes effect.",
        ],
      },
      {
        heading: "5. Sharing Data with Third Parties",
        body: [
          "We do not sell or share your data with third parties, except where required by law or necessary for the technical operation of the site (for example, hosting and analytics providers who are required to keep data confidential).",
        ],
      },
      {
        heading: "6. Data Retention",
        body: [
          "Visit and click statistics are retained for a reasonable period solely for analytical purposes, after which they may be aggregated or deleted.",
        ],
      },
      {
        heading: "7. Your Rights",
        body: [
          "You may block cookies in your browser settings at any time, request information about what data is associated with you, and contact us with any questions.",
        ],
      },
      {
        heading: "8. Children's Privacy",
        body: ["The site is not intended for children under 16, and we do not knowingly collect data about them."],
      },
      {
        heading: "9. Changes to This Policy",
        body: [
          "We may update this policy from time to time. When changes are made, the “Last updated” date on this page will be revised accordingly.",
        ],
      },
      {
        heading: "10. Contact Us",
        body: ["If you have questions about privacy, you can reach us through the contact details listed on the site."],
      },
    ],
  },
  // TODO: machine-translated placeholder copied from ru, pending a real kk translation.
  kk: {
    title: "Политика конфиденциальности",
    updated: "Последнее обновление: декабрь 2026",
    intro:
      "InEverest («мы», «наш сайт») уважает вашу конфиденциальность. В этом документе объясняется, какие данные мы собираем при посещении сайта, как мы их используем и какие права есть у вас как у пользователя.",
    sections: [
      {
        heading: "1. Какие данные мы собираем",
        body: [
          "При посещении сайта автоматически собираются технические данные: IP-адрес, тип браузера и операционной системы, тип устройства, примерное географическое положение (страна), просмотренные страницы, сайт-источник перехода (referrer) и дата/время визита.",
          "Мы не собираем имена, адреса электронной почты или иные напрямую идентифицирующие данные, если вы сами не предоставляете их нам (например, через форму связи).",
        ],
      },
      {
        heading: "2. Использование cookie-файлов",
        body: [
          "Сайт использует необходимые cookie-файлы для различения уникальных посетителей и точного подсчёта статистики посещений.",
          "Эти cookie не содержат персональных данных и не используются для отслеживания между сайтами (cross-site tracking) или рекламного профилирования. Вы можете в любой момент заблокировать или удалить cookie в настройках своего браузера.",
        ],
      },
      {
        heading: "3. Как мы используем данные",
        body: [
          "Собранные данные используются исключительно в статистических и аналитических целях: чтобы понимать, как используется сайт, улучшать контент и пользовательский опыт, а также выявлять технические проблемы.",
          "Мы не используем эти данные для вашей персональной идентификации или для отправки прямых маркетинговых рассылок.",
        ],
      },
      {
        heading: "4. Реклама и партнёрские ссылки",
        body: [
          "На сайте размещены рекламные блоки и ссылки, которые могут вести на сайты партнёров. При переходе по таким ссылкам может фиксироваться сам факт клика (без персональных данных) — для оценки эффективности рекламы.",
          "В настоящее время мы не используем сторонние рекламные сети (например, Google Ads, Meta Audience Network). Если это изменится в будущем, данная политика будет обновлена до вступления изменений в силу.",
        ],
      },
      {
        heading: "5. Передача данных третьим лицам",
        body: [
          "Мы не продаём и не передаём ваши данные третьим лицам, за исключением случаев, когда это требуется по закону или необходимо для технического обслуживания сайта (например, партнёры по хостингу и аналитике, обязанные соблюдать конфиденциальность данных).",
        ],
      },
      {
        heading: "6. Срок хранения данных",
        body: [
          "Статистические данные о посещениях и кликах хранятся в течение разумного периода исключительно для целей анализа, после чего могут агрегироваться или удаляться.",
        ],
      },
      {
        heading: "7. Ваши права",
        body: [
          "Вы вправе в любой момент заблокировать cookie в настройках браузера, запросить информацию о том, какие данные связаны с вами, и обратиться к нам с любым вопросом.",
        ],
      },
      {
        heading: "8. Конфиденциальность несовершеннолетних",
        body: ["Сайт не предназначен для детей младше 16 лет, и мы сознательно не собираем данные о них."],
      },
      {
        heading: "9. Изменения в политике",
        body: [
          "Мы можем периодически обновлять данную политику. При внесении изменений дата «Последнее обновление» на этой странице будет актуализирована.",
        ],
      },
      {
        heading: "10. Связаться с нами",
        body: ["По вопросам, связанным с конфиденциальностью, вы можете связаться с нами через контакты, указанные на сайте."],
      },
    ],
  },
};
