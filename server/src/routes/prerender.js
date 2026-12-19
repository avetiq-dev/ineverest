import { Router } from "express";
import { extractIp } from "../lib/geo.js";
import { detectLocaleFromIp } from "../lib/countryLocale.js";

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
  uz: {
    homeTitle: "InEverest — moliya, texnologiya, salomatlik va boshqa mavzulardagi maqolalar",
    homeDescription: "InEverest saytida moliya, texnologiya, salomatlik, sayohat va boshqa mavzularda foydali va qiziqarli maqolalarni o'qing.",
    privacyTitle: "Maxfiylik siyosati",
    privacyDescription: "InEverest maxfiylik siyosati: qanday ma'lumotlarni yig'amiz, cookie-fayllardan qanday foydalanamiz va foydalanuvchi huquqlari.",
    categoryDescription: (name) => `InEverest saytida «${name}» kategoriyasidagi maqolalarni o'qing.`,
  },
  uk: {
    homeTitle: "InEverest — статті про фінанси, технології, здоров'я та інше",
    homeDescription: "Читайте корисні та цікаві статті про фінанси, технології, здоров'я, подорожі та інші теми на InEverest.",
    privacyTitle: "Політика конфіденційності",
    privacyDescription: "Політика конфіденційності InEverest: які дані ми збираємо, як використовуємо файли cookie та які права мають користувачі.",
    categoryDescription: (name) => `Статті в категорії «${name}» на InEverest.`,
  },
  ky: {
    homeTitle: "InEverest — каржы, технология, ден соолук жана башка темалар боюнча макалалар",
    homeDescription: "InEverest сайтында каржы, технология, ден соолук, саякат жана башка темалар боюнча пайдалуу жана кызыктуу макалаларды окуңуз.",
    privacyTitle: "Купуялык саясаты",
    privacyDescription: "InEverest купуялык саясаты: биз кандай маалымат чогултабыз, cookie файлдарын кантип колдонобуз жана колдонуучунун укуктары.",
    categoryDescription: (name) => `InEverest сайтында «${name}» категориясындагы макалаларды окуңуз.`,
  },
  tg: {
    homeTitle: "InEverest — мақолаҳо дар бораи молия, технология, саломатӣ ва дигар мавзӯъҳо",
    homeDescription: "Дар InEverest мақолаҳои муфид ва ҷолибро дар бораи молия, технология, саломатӣ, сайёҳат ва дигар мавзӯъҳо хонед.",
    privacyTitle: "Сиёсати махфият",
    privacyDescription: "Сиёсати махфияти InEverest: кадом маълумотро мо ҷамъ мекунем, чӣ тавр cookie-ҳоро истифода мебарем ва ҳуқуқҳои корбар.",
    categoryDescription: (name) => `Мақолаҳои категорияи «${name}»-ро дар InEverest хонед.`,
  },
  az: {
    homeTitle: "InEverest — maliyyə, texnologiya, sağlamlıq və digər mövzularda məqalələr",
    homeDescription: "InEverest-də maliyyə, texnologiya, sağlamlıq, səyahət və digər mövzularda faydalı və maraqlı məqalələr oxuyun.",
    privacyTitle: "Məxfilik siyasəti",
    privacyDescription: "InEverest-in məxfilik siyasəti: hansı məlumatları toplayırıq, cookie-lərdən necə istifadə edirik və istifadəçi hüquqları.",
    categoryDescription: (name) => `InEverest saytında «${name}» kateqoriyasındakı məqalələri oxuyun.`,
  },
  ro: {
    homeTitle: "InEverest — articole despre finanțe, tehnologie, sănătate și altele",
    homeDescription: "Citește articole utile și interesante despre finanțe, tehnologie, sănătate, călătorii și alte teme pe InEverest.",
    privacyTitle: "Politica de confidențialitate",
    privacyDescription: "Politica de confidențialitate InEverest: ce date colectăm, cum folosim cookie-urile și drepturile utilizatorilor.",
    categoryDescription: (name) => `Articole din categoria „${name}” pe InEverest.`,
  },
  be: {
    homeTitle: "InEverest — артыкулы пра фінансы, тэхналогіі, здароўе і іншае",
    homeDescription: "Чытайце карысныя і цікавыя артыкулы пра фінансы, тэхналогіі, здароўе, падарожжы і іншыя тэмы на InEverest.",
    privacyTitle: "Палітыка канфідэнцыйнасці",
    privacyDescription: "Палітыка канфідэнцыйнасці InEverest: якія дадзеныя мы збіраем, як выкарыстоўваем cookie-файлы і якія правы ёсць у карыстальнікаў.",
    categoryDescription: (name) => `Артыкулы ў катэгорыі «${name}» на InEverest.`,
  },
  tr: {
    homeTitle: "InEverest — finans, teknoloji, sağlık ve daha fazlası hakkında makaleler",
    homeDescription: "InEverest'te finans, teknoloji, sağlık, seyahat ve diğer konularda faydalı ve ilgi çekici makaleler okuyun.",
    privacyTitle: "Gizlilik Politikası",
    privacyDescription: "InEverest Gizlilik Politikası: hangi verileri topluyoruz, çerezleri nasıl kullanıyoruz ve kullanıcı haklarınız.",
    categoryDescription: (name) => `InEverest'te «${name}» kategorisindeki makaleleri inceleyin.`,
  },
  es: {
    homeTitle: "InEverest — artículos sobre finanzas, tecnología, salud y más",
    homeDescription: "Lee artículos útiles e interesantes sobre finanzas, tecnología, salud, viajes y otros temas en InEverest.",
    privacyTitle: "Política de privacidad",
    privacyDescription: "Política de privacidad de InEverest: qué datos recopilamos, cómo usamos las cookies y tus derechos como usuario.",
    categoryDescription: (name) => `Explora los artículos de la categoría «${name}» en InEverest.`,
  },
  pt: {
    homeTitle: "InEverest — artigos sobre finanças, tecnologia, saúde e muito mais",
    homeDescription: "Leia artigos úteis e interessantes sobre finanças, tecnologia, saúde, viagens e outros temas no InEverest.",
    privacyTitle: "Política de Privacidade",
    privacyDescription: "Política de Privacidade da InEverest: quais dados coletamos, como usamos cookies e seus direitos como usuário.",
    categoryDescription: (name) => `Veja os artigos da categoria «${name}» no InEverest.`,
  },
  id: {
    homeTitle: "InEverest — artikel tentang keuangan, teknologi, kesehatan, dan lainnya",
    homeDescription: "Baca artikel bermanfaat dan menarik tentang keuangan, teknologi, kesehatan, perjalanan, dan topik lainnya di InEverest.",
    privacyTitle: "Kebijakan Privasi",
    privacyDescription: "Kebijakan Privasi InEverest: data apa yang kami kumpulkan, bagaimana kami menggunakan cookie, dan hak Anda sebagai pengguna.",
    categoryDescription: (name) => `Jelajahi artikel dalam kategori «${name}» di InEverest.`,
  },
  bn: {
    homeTitle: "InEverest — অর্থ, প্রযুক্তি, স্বাস্থ্য এবং আরও বিষয়ে নিবন্ধ",
    homeDescription: "InEverest-এ অর্থ, প্রযুক্তি, স্বাস্থ্য, ভ্রমণ এবং অন্যান্য বিষয়ে উপযোগী ও আকর্ষণীয় নিবন্ধ পড়ুন।",
    privacyTitle: "গোপনীয়তা নীতি",
    privacyDescription: "InEverest-এর গোপনীয়তা নীতি: আমরা কী তথ্য সংগ্রহ করি, কুকি কীভাবে ব্যবহার করি এবং ব্যবহারকারীর অধিকার।",
    categoryDescription: (name) => `InEverest-এ «${name}» বিভাগের নিবন্ধগুলো দেখুন।`,
  },
  th: {
    homeTitle: "InEverest — บทความเกี่ยวกับการเงิน เทคโนโลยี สุขภาพ และอื่นๆ",
    homeDescription: "อ่านบทความที่เป็นประโยชน์และน่าสนใจเกี่ยวกับการเงิน เทคโนโลยี สุขภาพ การเดินทาง และหัวข้ออื่นๆ ที่ InEverest",
    privacyTitle: "นโยบายความเป็นส่วนตัว",
    privacyDescription: "นโยบายความเป็นส่วนตัวของ InEverest: ข้อมูลที่เราเก็บรวบรวม วิธีที่เราใช้คุกกี้ และสิทธิ์ของผู้ใช้",
    categoryDescription: (name) => `อ่านบทความในหมวดหมู่ «${name}» ที่ InEverest`,
  },
  km: {
    homeTitle: "InEverest — អត្ថបទអំពីហិរញ្ញវត្ថុ បច្ចេកវិទ្យា សុខភាព និងច្រើនទៀត",
    homeDescription: "អានអត្ថបទមានប្រយោជន៍ និងគួរឱ្យចាប់អារម្មណ៍អំពីហិរញ្ញវត្ថុ បច្ចេកវិទ្យា សុខភាព ការធ្វើដំណើរ និងប្រធានបទផ្សេងទៀតនៅលើ InEverest។",
    privacyTitle: "គោលការណ៍ឯកជនភាព",
    privacyDescription: "គោលការណ៍ឯកជនភាពរបស់ InEverest: ទិន្នន័យអ្វីដែលយើងប្រមូល របៀបដែលយើងប្រើខូគី និងសិទ្ធិរបស់អ្នកប្រើប្រាស់។",
    categoryDescription: (name) => `មើលអត្ថបទក្នុងប្រភេទ «${name}» នៅលើ InEverest។`,
  },
  si: {
    homeTitle: "InEverest — මූල්‍ය, තාක්ෂණ, සෞඛ්‍ය සහ තවත් කරුණු පිළිබඳ ලිපි",
    homeDescription: "InEverest හි මූල්‍ය, තාක්ෂණ, සෞඛ්‍ය, සංචාරක සහ වෙනත් මාතෘකා පිළිබඳ ප්‍රයෝජනවත් හා රසවත් ලිපි කියවන්න.",
    privacyTitle: "පෞද්ගලිකත්ව ප්‍රතිපත්තිය",
    privacyDescription: "InEverest හි පෞද්ගලිකත්ව ප්‍රතිපත්තිය: අප එකතු කරන දත්ත මොනවාද, කුකීස් භාවිතා කරන ආකාරය සහ පරිශීලක අයිතිවාසිකම්.",
    categoryDescription: (name) => `InEverest හි «${name}» වර්ගයේ ලිපි කියවන්න.`,
  },
  ur: {
    homeTitle: "InEverest — مالیات، ٹیکنالوجی، صحت اور دیگر موضوعات پر مضامین",
    homeDescription: "InEverest پر مالیات، ٹیکنالوجی، صحت، سفر اور دیگر موضوعات پر مفید اور دلچسپ مضامین پڑھیں۔",
    privacyTitle: "رازداری کی پالیسی",
    privacyDescription: "InEverest کی رازداری کی پالیسی: ہم کون سا ڈیٹا جمع کرتے ہیں، کوکیز کیسے استعمال کرتے ہیں، اور صارف کے حقوق۔",
    categoryDescription: (name) => `InEverest پر «${name}» زمرے کے مضامین دیکھیں۔`,
  },
  ms: {
    homeTitle: "InEverest — artikel mengenai kewangan, teknologi, kesihatan dan lain-lain",
    homeDescription: "Baca artikel berguna dan menarik mengenai kewangan, teknologi, kesihatan, perjalanan dan topik lain di InEverest.",
    privacyTitle: "Dasar Privasi",
    privacyDescription: "Dasar Privasi InEverest: data apa yang kami kumpul, cara kami menggunakan kuki dan hak pengguna anda.",
    categoryDescription: (name) => `Lihat artikel dalam kategori «${name}» di InEverest.`,
  },
  tl: {
    homeTitle: "InEverest — mga artikulo tungkol sa pananalapi, teknolohiya, kalusugan at iba pa",
    homeDescription: "Magbasa ng kapaki-pakinabang at kawili-wiling mga artikulo tungkol sa pananalapi, teknolohiya, kalusugan, paglalakbay at iba pang paksa sa InEverest.",
    privacyTitle: "Patakaran sa Privacy",
    privacyDescription: "Patakaran sa Privacy ng InEverest: anong data ang kinokolekta namin, paano namin ginagamit ang cookies, at ang mga karapatan mo bilang user.",
    categoryDescription: (name) => `Tingnan ang mga artikulo sa kategoryang «${name}» sa InEverest.`,
  },
  ko: {
    homeTitle: "InEverest — 금융, 기술, 건강 등에 관한 기사",
    homeDescription: "InEverest에서 금융, 기술, 건강, 여행 등 다양한 주제에 대한 유용하고 흥미로운 기사를 읽어보세요.",
    privacyTitle: "개인정보 보호정책",
    privacyDescription: "InEverest 개인정보 보호정책: 수집하는 데이터, 쿠키 사용 방법 및 사용자 권리.",
    categoryDescription: (name) => `InEverest에서 «${name}» 카테고리의 기사를 확인하세요.`,
  },
  ja: {
    homeTitle: "InEverest — 金融、テクノロジー、健康などに関する記事",
    homeDescription: "InEverestで、金融、テクノロジー、健康、旅行などに関する役立つ記事をお読みください。",
    privacyTitle: "プライバシーポリシー",
    privacyDescription: "InEverestのプライバシーポリシー：収集するデータ、クッキーの使用方法、ユーザーの権利について。",
    categoryDescription: (name) => `InEverestで「${name}」カテゴリーの記事をご覧ください。`,
  },
  vi: {
    homeTitle: "InEverest — bài viết về tài chính, công nghệ, sức khỏe và hơn thế nữa",
    homeDescription: "Đọc các bài viết hữu ích và thú vị về tài chính, công nghệ, sức khỏe, du lịch và các chủ đề khác trên InEverest.",
    privacyTitle: "Chính sách bảo mật",
    privacyDescription: "Chính sách bảo mật của InEverest: dữ liệu nào chúng tôi thu thập, cách chúng tôi sử dụng cookie và quyền của người dùng.",
    categoryDescription: (name) => `Xem các bài viết trong danh mục «${name}» trên InEverest.`,
  },
  fr: {
    homeTitle: "InEverest — articles sur la finance, la technologie, la santé et plus encore",
    homeDescription: "Lisez des articles utiles et intéressants sur la finance, la technologie, la santé, les voyages et d'autres sujets sur InEverest.",
    privacyTitle: "Politique de confidentialité",
    privacyDescription: "Politique de confidentialité d'InEverest : quelles données nous collectons, comment nous utilisons les cookies et vos droits en tant qu'utilisateur.",
    categoryDescription: (name) => `Parcourez les articles de la catégorie « ${name} » sur InEverest.`,
  },
  ne: {
    homeTitle: "InEverest — वित्त, प्रविधि, स्वास्थ्य र थप विषयमा लेखहरू",
    homeDescription: "InEverest मा वित्त, प्रविधि, स्वास्थ्य, यात्रा र अन्य विषयमा उपयोगी र रोचक लेखहरू पढ्नुहोस्।",
    privacyTitle: "गोपनीयता नीति",
    privacyDescription: "InEverest को गोपनीयता नीति: हामीले कस्तो डाटा सङ्कलन गर्छौं, कुकीहरू कसरी प्रयोग गर्छौं र प्रयोगकर्ताको अधिकार।",
    categoryDescription: (name) => `InEverest मा «${name}» श्रेणीका लेखहरू हेर्नुहोस्।`,
  },
  ar: {
    homeTitle: "InEverest — مقالات عن المالية والتكنولوجيا والصحة والمزيد",
    homeDescription: "اقرأ مقالات مفيدة وممتعة عن المالية والتكنولوجيا والصحة والسفر ومواضيع أخرى على InEverest.",
    privacyTitle: "سياسة الخصوصية",
    privacyDescription: "سياسة خصوصية InEverest: ما البيانات التي نجمعها، وكيف نستخدم ملفات تعريف الارتباط، وحقوقك كمستخدم.",
    categoryDescription: (name) => `تصفح مقالات فئة «${name}» على InEverest.`,
  },
  zh: {
    homeTitle: "InEverest — 关于金融、科技、健康等话题的文章",
    homeDescription: "在 InEverest 阅读关于金融、科技、健康、旅行等话题的实用且有趣的文章。",
    privacyTitle: "隐私政策",
    privacyDescription: "InEverest 隐私政策：我们收集哪些数据、如何使用 Cookie 以及您作为用户的权利。",
    categoryDescription: (name) => `在 InEverest 浏览「${name}」分类下的文章。`,
  },
};

function truncate(str, maxLen = 200) {
  const clean = String(str ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, clean.lastIndexOf(" ", maxLen))}…`;
}

// Mirrors pickLocaleContent in public.js — admin pre-fills every tenant
// locale with an (initially empty) content object, so a missing translation
// shows up as `title: ""` rather than an absent key.
function pickLocaleContent(content, locale, defaultLocale) {
  const hasTitle = (l) => content[l]?.title?.trim();
  const candidates = [locale, defaultLocale, "en", ...Object.keys(content).filter((k) => k !== "images")];
  const found = candidates.find(hasTitle);
  return found ? content[found] : content[defaultLocale] ?? {};
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderHead({ siteUrl, locale, title, description, path, image, type = "website", jsonLd }) {
  const canonical = `${siteUrl}${path}`;

  return `<!doctype html>
<html lang="${locale}">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(title)} | ${SITE_NAME}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${canonical}" />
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
  const rest = (req.params[0] || "").split("/").filter(Boolean);
  const ip = extractIp(req.headers["x-forwarded-for"], req.headers["x-real-ip"], req.socket.remoteAddress);
  const locale = detectLocaleFromIp(ip, locales, "en");
  const strings = SEO_STRINGS[locale] ?? SEO_STRINGS.en ?? SEO_STRINGS[defaultLocale];
  const head = (opts) => renderHead({ siteUrl, locale, ...opts });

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
      const loc = pickLocaleContent(row.content, locale, defaultLocale);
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
            mainEntityOfPage: `${siteUrl}/article/${slug}`,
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
