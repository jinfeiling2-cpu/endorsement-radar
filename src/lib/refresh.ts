import { lookup } from "node:dns/promises";
import { classifyFinding, type Finding, type Source, type Workspace } from "./workspace";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

function isPrivateAddress(address: string) {
  const ip = address.toLowerCase().split("%")[0];
  if (ip === "::1" || ip === "::" || ip.startsWith("fc") || ip.startsWith("fd") || /^fe[89ab]/.test(ip)) return true;
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  return parts[0] === 10 || parts[0] === 127 || parts[0] === 0 || parts[0] === 169 && parts[1] === 254
    || parts[0] === 192 && parts[1] === 168 || parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31;
}

async function validatePublicHttps(raw: string) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Only public HTTPS source URLs are supported.");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local")) throw new Error("Local network sources are not allowed.");
  const addresses = await lookup(host, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) throw new Error("Source resolves to a private network address.");
  return url;
}

async function safeFetch(raw: string, fetchImpl: FetchLike) {
  let url = await validatePublicHttps(raw);
  const robotsUrl = new URL("/robots.txt", url);
  const robotsResponse = await fetchImpl(robotsUrl.toString(), {
    redirect: "manual",
    headers: { "user-agent": "EndorsementRadar/1.0 (personal local use)" },
    signal: AbortSignal.timeout(8_000),
  });
  if (robotsResponse.status >= 300 && robotsResponse.status < 400) throw new Error("robots.txt redirects; source skipped for safety.");
  if (!robotsResponse.ok) throw new Error(`robots.txt unavailable (HTTP ${robotsResponse.status}); source skipped for safety.`);
  const robots = await robotsResponse.text();
  if (robots.length > 300_000) throw new Error("robots.txt exceeds size limit.");
  if (!robotsAllows(robots, url.pathname)) throw new Error("robots.txt disallows this path.");
  for (let redirects = 0; redirects <= 4; redirects += 1) {
    const response = await fetchImpl(url.toString(), {
      redirect: "manual",
      headers: { "user-agent": "EndorsementRadar/1.0 (personal local use)", accept: "text/html,application/xhtml+xml" },
      signal: AbortSignal.timeout(12_000),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || redirects === 4) throw new Error("Redirect limit reached.");
      const target = new URL(location, url);
      if (target.origin !== url.origin) throw new Error("Cross-origin redirects are not followed.");
      url = await validatePublicHttps(target.toString());
      continue;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const type = response.headers.get("content-type") || "";
    if (!type.includes("text/html") && !type.includes("application/xhtml+xml")) throw new Error("Source did not return an HTML page.");
    const html = await response.text();
    if (html.length > 1_500_000) throw new Error("Source page is larger than the 1.5 MB limit.");
    return { url: url.toString(), html };
  }
  throw new Error("Redirect limit reached.");
}

function robotsAllows(text: string, pathname: string) {
  const lines = text.split(/\r?\n/).map((line) => line.split("#")[0].trim());
  let applies = false;
  let inWildcardGroup = false;
  let rules: { directive: string; path: string }[] = [];
  const wildcardRules: typeof rules = [];
  for (const line of lines) {
    if (!line) {
      if (inWildcardGroup) wildcardRules.push(...rules);
      applies = false;
      inWildcardGroup = false;
      rules = [];
      continue;
    }
    const split = line.indexOf(":");
    if (split < 0) continue;
    const key = line.slice(0, split).trim().toLowerCase();
    const value = line.slice(split + 1).trim();
    if (key === "user-agent") {
      if (inWildcardGroup) wildcardRules.push(...rules);
      rules = [];
      inWildcardGroup = value === "*";
      applies = inWildcardGroup;
    } else if (applies && (key === "disallow" || key === "allow") && value) {
      rules.push({ directive: key, path: value });
    }
  }
  if (inWildcardGroup) wildcardRules.push(...rules);
  const matching = wildcardRules.filter((rule) => pathname.startsWith(rule.path)).sort((a, b) => b.path.length - a.path.length);
  return !matching.length || matching[0].directive === "allow";
}

function htmlText(html: string) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, value: string) => String.fromCodePoint(Number(value)))
    .replace(/&#x([\da-f]+);/gi, (_, value: string) => String.fromCodePoint(parseInt(value, 16)))
    .replace(/\s+/g, " ")
    .trim();
}

function extractAnchors(html: string, baseUrl: string) {
  const rows: { title: string; url: string; context: string }[] = [];
  const seen = new Set<string>();
  for (const match of html.matchAll(/<a\b([^>]*?)href\s*=\s*(["'])(.*?)\2[^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = match[3];
    let url: URL;
    try {
      url = new URL(href, baseUrl);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" || url.hostname !== new URL(baseUrl).hostname) continue;
    url.hash = "";
    let title = htmlText(match[4]);
    let slug = url.pathname.split("/").filter(Boolean).at(-1) || "";
    try { slug = decodeURIComponent(slug); } catch { /* Keep the encoded path if a publisher emits malformed escapes. */ }
    slug = slug.replace(/[-_]+/g, " ").trim();
    if (title.length < 8 || /^(?:(?:shop now\s*)?(?:立即选购|立即選購)?|立即选购|立即選購|了解更多|learn more)$/i.test(title.trim())) title = slug;
    if (title.length < 8 || title.length > 180 || seen.has(url.toString())) continue;
    seen.add(url.toString());
    const at = match.index ?? 0;
    const listStart = Math.max(html.lastIndexOf("<article", at), html.lastIndexOf("<li", at));
    const articleStart = listStart >= 0 && at - listStart < 1600 ? listStart : at;
    const closeArticle = articleStart === at ? -1 : html.slice(at + match[0].length).search(/<\/(?:article|li)\s*>/i);
    const nextAnchor = html.slice(at + match[0].length).search(/<a\b/i);
    const contextEnd = closeArticle >= 0 && closeArticle < 2400
      ? at + match[0].length + closeArticle
      : at + match[0].length + Math.min(nextAnchor < 0 ? 500 : nextAnchor, 500);
    rows.push({ title, url: url.toString(), context: `${htmlText(html.slice(articleStart, contextEnd))} ${slug}`.trim() });
    if (rows.length >= 300) break;
  }
  return rows;
}

const datePattern = /20\d{2}\s*(?:[-/.年])\s*\d{1,2}\s*(?:[-/.月])\s*\d{1,2}\s*日?/g;

function parseDate(value: string) {
  const parts = value.match(/(20\d{2})\s*(?:[-/.年])\s*(\d{1,2})\s*(?:[-/.月])\s*(\d{1,2})/);
  if (!parts) return undefined;
  const year = Number(parts[1]);
  const month = Number(parts[2]);
  const day = Number(parts[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return undefined;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function deriveActivityDates(text: string) {
  const matches = [...text.matchAll(datePattern)];
  for (let index = 0; index < matches.length - 1; index += 1) {
    const first = matches[index];
    const second = matches[index + 1];
    const separator = text.slice((first.index ?? 0) + first[0].length, second.index ?? 0);
    if (!/(?:至|到|[-~～—]|\bto\b)/i.test(separator)) continue;
    const startAt = parseDate(first[0]);
    const endAt = parseDate(second[0]);
    if (startAt && endAt && startAt <= endAt) return { startAt, endAt };
  }
  return {};
}

const excludedActivityText = /薪酬|福利|职业发展|成长体系|人才招聘|校园招聘|招聘岗位|加盟招募|特许经营商公开招募|停止.*招募|餐厅信息公示|门店信息|健康养殖管理理念|供应链管理|养殖管理|投资者关系|investor relations|财报|ESG报告|产品目录|商品分类|菜单导航|品牌历程|加盟流程|menu navigation/i;
const activitySignal = /活动|活動|优惠|優惠|促销|促銷|抽奖|抽獎|联名|聯名|快闪|快閃|开幕|開幕|启幕|亮相|发布会|發布會|体验|體驗|展览|展覽|演出|音乐节|音樂節|赛事|賽事|见面会|限定|上新|免费领|赠送|贈送|代言|品牌大使|合作官宣|抽个|勁賞|至抵|券|折|满减|滿減|赠品|festival|event|promotion|opening|launch|giveaway|collaboration|limited|deal|sale|offer|campaign|ambassador|open day|concert|performance|tournament|fair|exhibition|meet and greet|snowman|christmas|halloween|winter|holiday|seasonal|森活節奏|夢幻奇遇/i;
const genericListingTitle = /^(?:最新(?:优惠|優惠|活动|活動|消息)?|优惠|優惠|活动|活動|促销|促銷|新闻|新聞|新闻中心|品牌动态|全部(?:活动|活動|优惠|優惠)?|更多|了解更多|立即订餐|find out more|latest offers?|promotions?|events?)$/i;
const activityContentSignal = /活动|活動|优惠|優惠|促销|促銷|抽奖|抽獎|抽个|聯名|联名|快闪|快閃|开幕|開幕|启幕|發布會|发布会|体验|體驗|展览|展覽|演出|音乐节|音樂節|赛事|賽事|见面会|限定|上新|免费领|贈送|赠送|代言|品牌大使|勁賞|至抵|券|折|滿減|满减|赠品|festival|event|promotion|opening|launch|giveaway|collaboration|limited|deal|sale|offer|campaign|ambassador|open day|concert|performance|tournament|fair|exhibition|meet and greet|snowman|christmas|halloween|winter|holiday|seasonal|森活節奏|夢幻奇遇/i;

export function isActivityCandidate(title: string, context = "", structuredEvent = false) {
  const text = `${title} ${context}`;
  return !genericListingTitle.test(title.trim()) && !excludedActivityText.test(text)
    && (structuredEvent || activitySignal.test(title) && activityContentSignal.test(title));
}

function activityRegions(text: string, sourceRegion: string) {
  const regions = new Set<string>();
  if (/中国大陆|大陆地区|内地|中国内地|mainland china/i.test(text)) regions.add("CN");
  if (/香港|香港特别行政区|hong kong|\bhk\b/i.test(text)) regions.add("HK");
  if (/澳门|澳門|澳门特别行政区|macao|macau|\bmo\b/i.test(text)) regions.add("MO");
  if (/台湾|臺灣|台湾地区|taiwan|\btw\b/i.test(text)) regions.add("TW");
  if (regions.size) return { regions: [...regions], regionBasis: "content" as const };
  if (["CN", "HK", "MO", "TW"].includes(sourceRegion)) return { regions: [sourceRegion], regionBasis: "source" as const };
  return { regions: [], regionBasis: "unknown" as const };
}

export function parseActivityCandidates(source: Source, html: string, now = new Date()): Finding[] {
  const text = htmlText(html);
  const links = extractAnchors(html, source.url);
  const structuredEvents: { title: string; url: string; context: string; startAt?: string; endAt?: string; structuredEvent: true }[] = [];
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const collect = (value: unknown) => {
        if (!value || typeof value !== "object") return;
        if (Array.isArray(value)) { value.forEach(collect); return; }
        const item = value as Record<string, unknown>;
        const types = Array.isArray(item["@type"]) ? item["@type"] : [item["@type"]];
        if (types.some((type) => typeof type === "string" && /event/i.test(type)) && typeof item.name === "string") {
          const url = typeof item.url === "string" ? new URL(item.url, source.url).toString() : source.url;
          const startAt = typeof item.startDate === "string" ? parseDate(item.startDate) : undefined;
          const endAt = typeof item.endDate === "string" ? parseDate(item.endDate) : undefined;
          const locationText = typeof item.location === "object" && item.location !== null ? JSON.stringify(item.location) : "";
          const context = `${typeof item.description === "string" ? item.description : ""} ${locationText}`.trim();
          structuredEvents.push({ title: item.name, url, context, startAt, endAt, structuredEvent: true });
        }
        Object.values(item).forEach(collect);
      };
      collect(JSON.parse(match[1]));
    } catch {
      // Ignore malformed embedded metadata and continue parsing visible links.
    }
  }
  const candidates = [
    ...links.filter((item) => isActivityCandidate(item.title, item.context)).map((item) => ({ ...item, startAt: undefined, endAt: undefined, structuredEvent: false as const })),
    ...structuredEvents.filter((item) => isActivityCandidate(item.title, item.context, true)),
  ].filter((item, index, all) => all.findIndex((other) => other.title === item.title && other.context === item.context
    || item.url !== source.url && other.url === item.url && other.title === item.title) === index);
  return candidates.map((item) => {
    const dates = item.startAt || item.endAt ? { startAt: item.startAt, endAt: item.endAt } : deriveActivityDates(`${item.title} ${item.context}`);
    const market = activityRegions(`${item.title} ${item.context}`, source.region);
    return {
      id: crypto.randomUUID(), entityId: source.entityId, sourceId: source.id,
      title: item.title, url: item.url, summary: item.context.slice(0, 420),
      ...market,
      ...dates, dateStatus: dates.startAt || dates.endAt ? "dated" as const : "unknown" as const,
      capturedAt: now.toISOString(), status: classifyFinding(dates, now), verification: "unreviewed" as const,
    };
  });
}

export async function refreshWorkspace(workspace: Workspace, options: { fetchImpl?: FetchLike; now?: Date } = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const now = options.now || new Date();
  const sources = workspace.sources.filter((source) => source.enabled);
  const findings: Finding[] = [];
  const errors: { sourceId: string; message: string }[] = [];
  const successfulIds = new Set<string>();
  let detailFetches = 0;
  for (const source of sources) {
    try {
      const page = await safeFetch(source.url, fetchImpl);
      successfulIds.add(source.id);
      const candidates = parseActivityCandidates(source, page.html, now);
      findings.push(...candidates);
      for (const finding of candidates) {
        if (detailFetches >= 30) break;
        if (finding.startAt || !activitySignal.test(finding.title)) continue;
        detailFetches += 1;
        try {
          const detail = await safeFetch(finding.url, fetchImpl);
          const dates = deriveActivityDates(htmlText(detail.html));
          if (!dates.startAt && !dates.endAt) continue;
          Object.assign(finding, dates, { dateStatus: "dated", status: classifyFinding(dates, now), summary: htmlText(detail.html).slice(0, 420) });
        } catch {
          // An inaccessible detail page stays as an undated lead; never infer dates from its URL or listing date.
        }
      }
    } catch (error) {
      errors.push({ sourceId: source.id, message: error instanceof Error ? error.message : "Source request failed." });
    }
  }
  const activeIds = new Set(sources.map((source) => source.id));
  const retained = workspace.findings.filter((finding) => !activeIds.has(finding.sourceId));
  const nextSources = workspace.sources.map((source: Source) => successfulIds.has(source.id) ? { ...source, lastCheckedAt: now.toISOString(), lastSuccessAt: now.toISOString() } : source);
  return { workspace: { ...workspace, sources: nextSources, findings: [...findings, ...retained] }, errors, checkedAt: now.toISOString() };
}
