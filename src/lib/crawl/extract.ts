import { safeSubmissionUrl } from "../data";

export type ListingItem = {
  title: string;
  url: string;
  publishedAt?: string;
  blurb?: string;
  labeledEnd?: string;
};

export type LeadTier = "usable" | "endorsement";

export type PlaceFit = "hongkong" | "excluded" | "unknown";

export type Lead = ListingItem & {
  publisher: string;
  tier: LeadTier;
  excerpt: string;
  verificationStatus: "pending";
  caveat: string;
  markets: string[];
  places: string[];
  placeFit: PlaceFit;
};

function visibleChar(code: number) {
  if (!Number.isFinite(code) || code < 32 || (code >= 0xe000 && code <= 0xf8ff)) return " ";
  return String.fromCodePoint(code);
}

const ENDORSEMENT = /代言|官宣|联名|联动|见面会|品牌大使|ambassador|partnership/i;
const USABLE = /免费|免費|领取|領取|￥|元起|买一送一|買一送一|买1送1|套餐|预约|发售|周边|优惠|優惠|減\$|减\$|HK\$/;
const NOISE = /招聘|校园招聘|财报|財報|业绩|業績|雇主|获奖|获獎|认证|quarter\s+20\d{2}\s+results/i;
const HK_PLACE = /香港|铜锣湾|銅鑼灣|尖沙咀|旺角|中环|中環|九龙|九龍|新界|港岛|港島|沙田|屯门|屯門|元朗|将军澳|將軍澳/;
const EXCLUDE_HK = /不含港澳台|不包括港澳|不含港澳|不包括香港|不含香港/;

export function decodeHtml(value: string) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => visibleChar(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => visibleChar(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

export function parseLooseDate(text: string) {
  const numeric = text.match(/(20\d{2})[.\-/年](\d{1,2})[.\-/月](\d{1,2})/);
  if (numeric) return toIso(numeric[1], numeric[2], numeric[3]);
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const named = text.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2}),?\s+(20\d{2})/i);
  if (!named) return undefined;
  const month = months.indexOf(named[1].slice(0, 3).toLowerCase()) + 1;
  return toIso(named[3], String(month), named[2]);
}

function toIso(year: string, month: string, day: string) {
  const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  return Number.isNaN(Date.parse(`${iso}T00:00:00Z`)) ? undefined : iso;
}

export function daysSince(isoDate: string, now: Date) {
  const published = Date.parse(`${isoDate}T00:00:00+08:00`);
  return Math.floor((now.getTime() - published) / 86_400_000);
}

export function allowedUrl(raw: string, base: string, hosts: string[]) {
  let absolute: string;
  try {
    absolute = new URL(raw, base).toString();
  } catch {
    return null;
  }
  const checked = safeSubmissionUrl(absolute);
  if (!checked.ok) return null;
  const url = new URL(checked.url);
  if (!hosts.includes(url.hostname.toLowerCase())) return null;
  url.hash = "";
  return url.toString();
}

function seenKey(url: string, title: string) {
  return `${url}\n${title}`;
}

function insideAnchor(html: string, index: number) {
  const before = html.slice(Math.max(0, index - 800), index);
  return before.lastIndexOf("<a") > before.lastIndexOf("</a");
}

export function describePlace(text: string, markets: string[] = []) {
  const places: string[] = [];
  if (EXCLUDE_HK.test(text)) places.push("不含港澳台");
  if (HK_PLACE.test(text)) places.push("香港");
  if (/澳门|澳門/.test(text)) places.push("澳门");
  for (const city of ["北京", "上海", "深圳", "广州", "杭州", "成都"]) {
    if (text.includes(city)) places.push(city);
  }
  if (text.includes("廣州")) places.push("广州");
  if (!places.length) places.push("未写明");
  let placeFit: PlaceFit = "unknown";
  if (places.includes("不含港澳台")) placeFit = "excluded";
  else if (places.includes("香港") || markets.includes("香港")) placeFit = "hongkong";
  else if (markets.includes("中国大陆")) placeFit = "excluded";
  return { places: [...new Set(places)], placeFit };
}

export function extractListing(html: string, pageUrl: string, hosts: string[], options?: { fallbackToPage?: boolean }) {
  const items: ListingItem[] = [];
  const seen = new Set<string>();
  function push(item: ListingItem) {
    const key = seenKey(item.url, item.title);
    if (seen.has(key) || item.title.length < 6 || item.title.length > 140) return;
    seen.add(key);
    items.push(item);
  }

  const anchors = html.matchAll(/<a\b([^>]*?)href\s*=\s*["']([^"']+)["']([^>]*)>([\s\S]*?)<\/a>/gi);
  for (const match of anchors) {
    const url = allowedUrl(match[2], pageUrl, hosts);
    if (!url || url === pageUrl) continue;
    const block = match[4];
    const heading = block.match(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/i);
    const classTitle = block.match(/<(?:h[1-4]|p|span)[^>]*class="[^"]*title[^"]*"[^>]*>([\s\S]*?)<\/(?:h[1-4]|p|span)>/i);
    const attrs = `${match[1]} ${match[3]}`;
    const attrTitle = attrs.match(/\btitle\s*=\s*["']([^"']+)["']/i)?.[1]
      || block.match(/\balt\s*=\s*["']([^"']+)["']/i)?.[1];
    const inner = decodeHtml(classTitle?.[1] || heading?.[1] || block);
    const title = inner.length >= 6 ? inner : decodeHtml(attrTitle || "");
    const after = html.slice((match.index ?? 0) + match[0].length, (match.index ?? 0) + match[0].length + 800).split(/<a\b/i)[0];
    const dated = block.match(/<time[^>]*>([\s\S]*?)<\/time>/i);
    const timeAttr = `${block} ${after}`.match(/<time[^>]*\bdatetime\s*=\s*["']([^"']+)["']/i);
    const publishedAt = parseLooseDate(dated?.[1] || "") || parseLooseDate(timeAttr?.[1] || "") || parseLooseDate(block) || parseLooseDate(after);
    push({ title, url, publishedAt });
  }

  for (const match of html.matchAll(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>/gi)) {
    if (insideAnchor(html, match.index ?? 0)) continue;
    const title = decodeHtml(match[1]);
    const after = html.slice((match.index ?? 0) + match[0].length, (match.index ?? 0) + match[0].length + 700).split(/<h[2-4]\b/i)[0];
    const hrefs = [...after.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map((item) => item[1]);
    const linked = hrefs.map((href) => allowedUrl(href, pageUrl, hosts)).find((href) => href && href !== pageUrl);
    const url = linked || (options?.fallbackToPage ? pageUrl : "");
    if (!url) continue;
    const blurb = decodeHtml(after.match(/<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] || "");
    push({ title, url, publishedAt: parseLooseDate(after), blurb: blurb.length >= 8 && blurb.length <= 80 ? blurb : undefined });
  }

  for (const match of html.matchAll(/data-start="(20\d{2}-\d{2}-\d{2})[^"]*"[\s\S]{0,180}?data-end="(20\d{2}-\d{2}-\d{2})[^"]*"([\s\S]{0,700}?)href\s*=\s*["']([^"']+)["']/gi)) {
    const url = allowedUrl(match[4], pageUrl, hosts);
    if (!url) continue;
    const titled = match[3].match(/ad-item-txt[^>]*>([\s\S]*?)</i)?.[1] || match[3];
    const title = decodeHtml(titled);
    push({ title, url, publishedAt: match[1], labeledEnd: match[2] });
  }
  return items;
}

export function classifyLead(item: ListingItem, publisher: string, now: Date, site?: { markets?: string[]; kind?: "news" | "promotions" }): Lead | null {
  if (NOISE.test(item.title) && !ENDORSEMENT.test(item.title)) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(now);
  const endStillListed = Boolean(item.labeledEnd && item.labeledEnd >= today);
  const endJustPassed = Boolean(item.labeledEnd && item.labeledEnd < today && daysSince(item.labeledEnd, now) <= 21);
  if (item.publishedAt) {
    const age = daysSince(item.publishedAt, now);
    if ((age < 0 || age > 150) && !endStillListed && !endJustPassed) return null;
  } else if (!endStillListed && !endJustPassed && site?.kind !== "promotions") return null;
  const endorsement = ENDORSEMENT.test(item.title);
  const fresh = !item.publishedAt || daysSince(item.publishedAt, now) <= 21;
  const usable = USABLE.test(item.title) && (fresh || endStillListed || endJustPassed || site?.kind === "promotions");
  const onOfferList = site?.kind === "promotions" && !item.publishedAt && /优惠|優惠|适用|適用/.test(`${item.title} ${item.blurb || ""}`);
  if (!endorsement && !usable && !onOfferList && !endStillListed) return null;
  const tier: LeadTier = usable || onOfferList || endStillListed || endJustPassed ? "usable" : "endorsement";
  const place = describePlace(`${item.title} ${item.blurb || ""}`, site?.markets || []);
  const caveat = item.labeledEnd
    ? `页面把这条标到 ${item.labeledEnd}。这是页面上的日期，去之前仍要打开原文。`
    : !item.publishedAt
      ? "优惠列表没有写结束日期。只说明这次打开页面时看得到。"
      : tier === "usable"
        ? "只看到列表标题和发布日期，结束日期未写明。发布后 21 天内先当作可能还有用。"
        : "这是代言或联动线索，不是已核实的优惠。结束日期未在列表写明。";
  return {
    ...item,
    publisher,
    tier,
    markets: site?.markets || [],
    places: place.places,
    placeFit: place.placeFit,
    excerpt: item.blurb || item.title,
    verificationStatus: "pending",
    caveat,
  };
}

export function htmlToPlain(html: string) {
  return decodeHtml(html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " "));
}

const CHROME = /关于我们|新闻中心|热点更新|联系我们|隐私政策|版权所有|AI导读|内容由AI|\|/;
const RANGE = [
  /本活动自\s*(20\d{2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日[\s\S]{0,40}?[至到]\s*(20\d{2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/g,
  /活动时间[:：]?\s*(20\d{2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日\s*[至到]\s*(20\d{2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/g,
];

function nearestActivityRange(plain: string, hintAt: number) {
  let best: RegExpMatchArray | undefined;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const pattern of RANGE) {
    pattern.lastIndex = 0;
    for (const match of plain.matchAll(pattern)) {
      const dist = Math.abs((match.index ?? 0) - hintAt);
      if (dist < bestDist) {
        best = match;
        bestDist = dist;
      }
    }
  }
  return best;
}

export function shortExcerpt(text: string, hint: string) {
  if (hint.trim().length < 4) return "";
  const plain = htmlToPlain(text);
  const hintAt = plain.indexOf(hint);
  if (hintAt < 0) return "";
  const stated = nearestActivityRange(plain, hintAt);
  if (stated) return `活动时间：${stated[1]}年${stated[2]}月${stated[3]}日至${stated[4]}年${stated[5]}月${stated[6]}日`;
  let from = 0;
  while (from < plain.length) {
    const at = plain.indexOf(hint, from);
    if (at < 0) return "";
    const slice = plain.slice(at, at + 80).replace(/\s+/g, " ").trim();
    const rest = slice.slice(hint.length).trim();
    if (rest.length >= 12 && !CHROME.test(slice)) return slice.length > 80 ? `${slice.slice(0, 80)}…` : slice;
    from = at + hint.length;
  }
  return "";
}
