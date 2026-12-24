// User-Agent based bot classification for the traffic reports.
//
// classifyUserAgent(ua) -> { type: "human" | "bot", name, agent, category }
//   name     platform / owner of the bot ("Google", "Facebook / Meta", ...)
//   agent    the specific crawler ("Googlebot", "facebookexternalhit", ...)
//   category one of BOT_CATEGORIES
//
// This trusts the User-Agent header: a script can pretend to be Googlebot.
// It is accurate for the well-behaved crawlers (search engines, social link
// previews, SEO and AI crawlers, uptime monitors), which is what the reports
// are for; unknown automation falls into the generic categories.

export const BOT_CATEGORIES = {
  search: "Search engine",
  social: "Social / link preview",
  ai: "AI crawler",
  seo: "SEO tool",
  ads: "Ad verification",
  monitoring: "Monitoring",
  archive: "Archive / dataset",
  script: "HTTP client / script",
  headless: "Headless browser",
  other: "Other bot",
};

// Order matters: first match wins, specific crawlers before generic ones.
const RULES = [
  // --- Google
  [/AdsBot-Google/i, "Google", "AdsBot-Google", "ads"],
  [/Mediapartners-Google/i, "Google", "AdSense (Mediapartners)", "ads"],
  [/Googlebot-Image/i, "Google", "Googlebot-Image", "search"],
  [/Googlebot-Video/i, "Google", "Googlebot-Video", "search"],
  [/Googlebot-News/i, "Google", "Googlebot-News", "search"],
  [/Google-InspectionTool/i, "Google", "Google Inspection Tool", "search"],
  [/Storebot-Google/i, "Google", "Storebot-Google", "search"],
  [/Google-Extended/i, "Google", "Google-Extended", "ai"],
  [/GoogleOther/i, "Google", "GoogleOther", "search"],
  [/Chrome-Lighthouse|Google Page Speed|PageSpeed/i, "Google", "PageSpeed / Lighthouse", "monitoring"],
  [/Google-Read-Aloud|Google-Site-Verification|FeedFetcher-Google|APIs-Google|GoogleProducer|Google-Safety/i, "Google", "Google service fetcher", "search"],
  [/Googlebot/i, "Google", "Googlebot", "search"],
  // --- Meta
  [/facebookexternalhit/i, "Facebook / Meta", "facebookexternalhit", "social"],
  [/facebookcatalog/i, "Facebook / Meta", "facebookcatalog", "social"],
  [/Facebot/i, "Facebook / Meta", "Facebot", "social"],
  [/meta-externalagent|meta-externalfetcher|meta-webindexer/i, "Facebook / Meta", "Meta external agent", "ai"],
  [/FacebookBot/i, "Facebook / Meta", "FacebookBot", "ai"],
  // --- Microsoft
  [/BingPreview/i, "Microsoft / Bing", "BingPreview", "search"],
  [/adidxbot/i, "Microsoft / Bing", "adidxbot", "ads"],
  [/bingbot|msnbot|MicrosoftPreview/i, "Microsoft / Bing", "Bingbot", "search"],
  // --- Other search engines
  [/YandexMetrika/i, "Yandex", "YandexMetrika", "monitoring"],
  [/Yandex(Bot|Images|Mobile|Direct|Video|Media|Blogs|Webmaster|Favicons|Accessibility|Screenshot|Antivirus|Market)?/i, "Yandex", "YandexBot", "search"],
  [/Baiduspider/i, "Baidu", "Baiduspider", "search"],
  [/DuckAssistBot/i, "DuckDuckGo", "DuckAssistBot", "ai"],
  [/DuckDuckBot|DuckDuckGo-Favicons/i, "DuckDuckGo", "DuckDuckBot", "search"],
  [/Applebot/i, "Apple", "Applebot", "search"],
  [/Slurp/i, "Yahoo", "Yahoo Slurp", "search"],
  [/Sogou/i, "Sogou", "Sogou spider", "search"],
  [/Yeti\//i, "Naver", "Yeti", "search"],
  [/SeznamBot/i, "Seznam", "SeznamBot", "search"],
  [/Qwantify/i, "Qwant", "Qwantify", "search"],
  [/PetalBot/i, "Huawei", "PetalBot", "search"],
  [/Mail\.RU_Bot|Mail\.ru/i, "Mail.ru", "Mail.RU_Bot", "search"],
  [/MojeekBot/i, "Mojeek", "MojeekBot", "search"],
  [/Bytespider|TikTokSpider/i, "ByteDance", "Bytespider", "ai"],
  [/Amazonbot/i, "Amazon", "Amazonbot", "ai"],
  // --- Social / link previews
  [/TelegramBot|Telegram Bot/i, "Telegram", "TelegramBot", "social"],
  [/Twitterbot/i, "X / Twitter", "Twitterbot", "social"],
  [/LinkedInBot/i, "LinkedIn", "LinkedInBot", "social"],
  [/Pinterestbot|Pinterest\//i, "Pinterest", "Pinterestbot", "social"],
  [/WhatsApp/i, "WhatsApp", "WhatsApp link preview", "social"],
  [/Slackbot|Slack-ImgProxy/i, "Slack", "Slackbot", "social"],
  [/Discordbot/i, "Discord", "Discordbot", "social"],
  [/vkShare|VKRobot|vk\.com/i, "VK", "VK link preview", "social"],
  [/OdnoklassnikiBot/i, "Odnoklassniki", "OdnoklassnikiBot", "social"],
  [/SkypeUriPreview|Skype/i, "Skype", "SkypeUriPreview", "social"],
  [/redditbot/i, "Reddit", "redditbot", "social"],
  [/Snapchat/i, "Snapchat", "Snapchat", "social"],
  [/Viber/i, "Viber", "Viber link preview", "social"],
  [/Embedly|Flipboard|Tumblr|Iframely|Bitlybot|SocialFlow/i, "Link preview service", "Link preview", "social"],
  // --- AI crawlers
  [/GPTBot/i, "OpenAI", "GPTBot", "ai"],
  [/ChatGPT-User/i, "OpenAI", "ChatGPT-User", "ai"],
  [/OAI-SearchBot/i, "OpenAI", "OAI-SearchBot", "ai"],
  [/ClaudeBot|Claude-Web|anthropic-ai|Claude-User|Claude-SearchBot/i, "Anthropic", "ClaudeBot", "ai"],
  [/PerplexityBot|Perplexity-User/i, "Perplexity", "PerplexityBot", "ai"],
  [/CCBot/i, "Common Crawl", "CCBot", "ai"],
  [/cohere-ai|cohere-training/i, "Cohere", "cohere-ai", "ai"],
  [/Diffbot/i, "Diffbot", "Diffbot", "ai"],
  [/ImagesiftBot|Omgilibot|omgili|Timpibot|YouBot|MistralAI-User|AI2Bot|Kangaroo Bot/i, "Other AI crawler", "AI crawler", "ai"],
  // --- SEO tools
  [/SemrushBot|SiteAuditBot|SemrushBot-SA/i, "Semrush", "SemrushBot", "seo"],
  [/AhrefsBot|AhrefsSiteAudit/i, "Ahrefs", "AhrefsBot", "seo"],
  [/MJ12bot/i, "Majestic", "MJ12bot", "seo"],
  [/DotBot|rogerbot/i, "Moz", "DotBot / rogerbot", "seo"],
  [/BLEXBot/i, "WebMeUp", "BLEXBot", "seo"],
  [/Screaming Frog/i, "Screaming Frog", "SEO Spider", "seo"],
  [/DataForSeoBot|SerpstatBot|Barkrowler|MegaIndex|linkdexbot|SISTRIX|Netpeak|ZoominfoBot|SEOkicks|Seobility|serpapi|SerpApi/i, "SEO tool", "SEO crawler", "seo"],
  // --- Monitoring
  [/UptimeRobot/i, "UptimeRobot", "UptimeRobot", "monitoring"],
  [/Pingdom/i, "Pingdom", "Pingdom", "monitoring"],
  [/StatusCake/i, "StatusCake", "StatusCake", "monitoring"],
  [/Site24x7/i, "Site24x7", "Site24x7", "monitoring"],
  [/GTmetrix/i, "GTmetrix", "GTmetrix", "monitoring"],
  [/Better ?Uptime|BetterStack|Uptime-Kuma|HetrixTools|Datadog|NewRelic|Nagios|Zabbix|Checkly|Cloudflare-Healthchecks|Cloudflare-Traffic-Manager/i, "Monitoring service", "Uptime monitor", "monitoring"],
  // --- Archives
  [/ia_archiver|archive\.org_bot|Wayback/i, "Internet Archive", "archive.org", "archive"],
  // --- Headless browsers / automation
  [/HeadlessChrome|PhantomJS|Puppeteer|Playwright|Selenium|webdriver|Cypress|Splash/i, "Headless browser", "Headless browser", "headless"],
  // --- HTTP clients / scripts
  [/^curl\//i, "Script", "curl", "script"],
  [/^Wget\//i, "Script", "wget", "script"],
  [/python-requests|python-urllib|aiohttp|httpx|Python\//i, "Script", "Python", "script"],
  [/Go-http-client/i, "Script", "Go http client", "script"],
  [/okhttp/i, "Script", "okhttp", "script"],
  [/node-fetch|axios|undici|got \(/i, "Script", "Node.js", "script"],
  [/Apache-HttpClient|Java\/|Jakarta|libwww-perl|LWP::|GuzzleHttp|PostmanRuntime|insomnia|HTTPie|Scrapy|RestSharp|Ruby|php\/|PHP\/|WinHttp|Dart\/|Mechanize/i, "Script", "HTTP client", "script"],
];

// Generic fallback: anything that calls itself a bot. "Cubot" is a phone brand.
const GENERIC_BOT = /(?<!cu)(bot|crawler|spider|crawl|scrape|scanner|checker|monitor|fetch|preview|validator)\b/i;

export function classifyUserAgent(userAgent) {
  const ua = String(userAgent || "").trim();
  if (!ua) return { type: "bot", name: "Script", agent: "No user agent", category: "script" };

  for (const [re, name, agent, category] of RULES) {
    if (re.test(ua)) {
      let finalAgent = agent;
      if (name === "Google" && agent === "Googlebot") finalAgent = /Mobile/i.test(ua) ? "Googlebot Smartphone" : "Googlebot Desktop";
      return { type: "bot", name, agent: finalAgent, category };
    }
  }
  if (GENERIC_BOT.test(ua)) {
    const token = /([A-Za-z0-9_.-]*(?:bot|crawler|spider)[A-Za-z0-9_.-]*)/i.exec(ua)?.[1] || "bot";
    return { type: "bot", name: "Unidentified bot", agent: token.slice(0, 60), category: "other" };
  }
  // Real browsers always send "Mozilla/5.0 ..."; anything else that is not a
  // known browser/app UA is almost certainly automation.
  if (!/^(Mozilla|Opera|Dalvik)\//i.test(ua)) {
    return { type: "bot", name: "Unidentified bot", agent: ua.slice(0, 60), category: "other" };
  }
  return { type: "human", name: null, agent: null, category: null };
}
