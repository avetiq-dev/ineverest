export const locales = ["hy", "ru", "en"];
export const defaultLocale = "hy";

export function isLocale(value) {
  return locales.includes(value);
}

const dictionaries = {
  hy: {
    siteName: "AnythingNeat",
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
  },
  ru: {
    siteName: "AnythingNeat",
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
  },
  en: {
    siteName: "AnythingNeat",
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
    body: [
      "Այս կայքն օգտագործում է cookie-ներ՝ այցելուների թվի հաշվառման և օգտվողի փորձը բարելավելու համար։",
      "Մենք հավաքում ենք հետևյալ տվյալները՝ IP հասցե, բրաուզերի և օպերացիոն համակարգի տեսակ, երկիր, այցելած էջեր և այցի ժամանակը։ Այս տվյալներն օգտագործվում են միայն վիճակագրական նպատակներով։",
      "Կայքում տեղադրված են գովազդային տեղեր, որոնք կարող են հղվել մեր այլ կայքերին։ Մենք չենք օգտագործում երրորդ կողմի գովազդային ցանցեր։",
      "Ձեր տվյալները չեն փոխանցվում երրորդ անձանց։ Եթե ունեք հարցեր, կարող եք կապվել մեզ հետ։",
    ],
  },
  ru: {
    title: "Политика конфиденциальности",
    body: [
      "Этот сайт использует файлы cookie для подсчёта посетителей и улучшения пользовательского опыта.",
      "Мы собираем следующие данные: IP-адрес, тип браузера и операционной системы, страну, посещённые страницы и время визита. Эти данные используются исключительно в статистических целях.",
      "На сайте размещены рекламные места, которые могут вести на другие наши сайты. Мы не используем сторонние рекламные сети.",
      "Ваши данные не передаются третьим лицам. Если у вас есть вопросы, вы можете связаться с нами.",
    ],
  },
  en: {
    title: "Privacy Policy",
    body: [
      "This website uses cookies to count visitors and improve the user experience.",
      "We collect the following data: IP address, browser and operating system type, country, visited pages, and visit time. This data is used solely for statistical purposes.",
      "The site contains ad placements that may link to our other websites. We do not use third-party ad networks.",
      "Your data is not shared with third parties. If you have any questions, you can contact us.",
    ],
  },
};
