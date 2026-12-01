import fs from "fs/promises";
import path from "path";
import { robotsAllows } from "./robots";
import { allowedUrl, extractListing, classifyLead, describePlace, htmlToPlain, shortExcerpt, type Lead } from "./extract";
import { SOURCE_SITES, allowedHosts, type SourceSite } from "./whitelist";

const AGENT = "EndorsementRadar/0.1";
const USABLE_TITLE = /免费|免費|领取|領取|优惠|優惠|減\$|减\$|HK\$|￥|买一送一|買一送一/;
const CACHE_PATH = path.join(process.cwd(), "data", "collect-cache.json");

export type CollectReport = {
  checkedAt: string;
  fetches: number;
  usable: Lead[];
  closed: Lead[];
  endorsements: Lead[];
  failures: { url: string; error: string }[];
  notes: string[];
};

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const robotsCache = new Map<string, string>();

async function readText(response: Response) {
  const length = Number(response.headers.get("content-length") || 0);
  if (length > 2_000_000) throw new Error("页面过大，已跳过");
  const text = await response.text();
  return text.slice(0, 1_500_000);
}

async function fetchAllowed(url: string, hosts: string[], fetchImpl: FetchLike, timeoutMs: number) {
  const allowed = allowedUrl(url, url, hosts);
  if (!allowed) throw new Error("链接不在白名单，或不是公开 http/https 地址");
  const target = new URL(allowed);
  const robotsUrl = `${target.origin}/robots.txt`;
  if (!robotsCache.has(target.hostname)) {
    try {
      const robots = await fetchImpl(robotsUrl, { headers: { "user-agent": AGENT }, signal: AbortSignal.timeout(timeoutMs) });
      robotsCache.set(target.hostname, robots.ok ? await robots.text() : "");
    } catch {
      robotsCache.set(target.hostname, "");
    }
  }
  const rules = robotsCache.get(target.hostname) || "";
  if (rules && !robotsAllows(rules, target.pathname)) throw new Error("robots.txt 不允许抓取该路径");
  const response = await fetchImpl(allowed, {
    headers: { "user-agent": AGENT, accept: "text/html" },
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`打开失败：${response.status}`);
  const finalUrl = allowedUrl(response.url || allowed, allowed, hosts);
  if (!finalUrl) throw new Error("跳转到了白名单以外的地址");
  return { url: finalUrl, html: await readText(response) };
}

function pathKey(url: string) {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}${parsed.pathname.replace(/\/$/, "")}`;
  } catch {
    return url;
  }
}

function wait(ms: number) {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

export async function collectLeads(options?: {
  fetchImpl?: FetchLike;
  now?: Date;
  sites?: SourceSite[];
  pauseMs?: number;
  timeoutMs?: number;
  detailLimit?: number;
}): Promise<CollectReport> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const now = options?.now ?? new Date();
  const sites = options?.sites ?? SOURCE_SITES;
  const hosts = allowedHosts(sites);
  const pauseMs = options?.pauseMs ?? 700;
  const timeoutMs = options?.timeoutMs ?? 12_000;
  const detailLimit = options?.detailLimit ?? 8;
  robotsCache.clear();
  const failures: CollectReport["failures"] = [];
  const notes = ["只访问预先登记的官网。新线索保持待核对，不会写入首页。"];
  const found: Lead[] = [];
  let fetches = 0;

  for (const site of sites) {
    for (const index of site.indexes) {
      await wait(pauseMs);
      try {
        fetches += 1;
        const page = await fetchAllowed(index, hosts, fetchImpl, timeoutMs);
        const listing = extractListing(page.html, page.url, hosts, { fallbackToPage: site.kind === "promotions" });
        if (!listing.length) notes.push(`${site.publisher} 的列表页没有解析出带标题的链接。`);
        const pageLeads = listing
          .map((item) => classifyLead(item, site.publisher, now, site))
          .filter((item): item is Lead => Boolean(item))
          .sort((a, b) => Number(USABLE_TITLE.test(b.title)) - Number(USABLE_TITLE.test(a.title)));
        let promoCount = 0;
        for (const lead of pageLeads) {
          if (found.some((row) => row.url === lead.url && row.title === lead.title)) continue;
          if (site.kind === "promotions" && lead.tier === "usable" && promoCount >= 6) continue;
          found.push(lead);
          if (site.kind === "promotions" && lead.tier === "usable") promoCount += 1;
        }
      } catch (error) {
        failures.push({ url: index, error: error instanceof Error ? error.message : "打开失败" });
      }
    }
  }

  found.sort((a, b) => {
    const fit = Number(b.placeFit === "hongkong") - Number(a.placeFit === "hongkong");
    if (fit) return fit;
    return (b.publishedAt || "").localeCompare(a.publishedAt || "");
  });
  const usableAll = found.filter((item) => item.tier === "usable");
  const usable = [
    ...usableAll.filter((item) => item.placeFit === "hongkong").slice(0, 8),
    ...usableAll.filter((item) => item.placeFit !== "hongkong").slice(0, 8),
  ];
  const endorsements = found.filter((item) => item.tier === "endorsement").slice(0, 8);
  const indexPaths = new Set(sites.flatMap((site) => site.indexes.map(pathKey)));
  const detailTargets = usable.filter((lead) => !indexPaths.has(pathKey(lead.url))).slice(0, detailLimit);

  for (const lead of detailTargets) {
    await wait(pauseMs);
    try {
      fetches += 1;
      const page = await fetchAllowed(lead.url, hosts, fetchImpl, timeoutMs);
      const plain = htmlToPlain(page.html).slice(0, 8000);
      const place = describePlace(`${lead.title} ${plain}`, lead.markets);
      lead.places = place.places;
      lead.placeFit = place.placeFit;
      const excerpt = shortExcerpt(page.html, lead.title.slice(0, 12));
      if (excerpt) lead.excerpt = excerpt;
    } catch (error) {
      failures.push({ url: lead.url, error: error instanceof Error ? error.message : "正文打开失败" });
    }
  }

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(now);
  const still: Lead[] = [];
  const closed: Lead[] = [];
  for (const lead of usable) {
    if (lead.labeledEnd) {
      if (lead.labeledEnd < today) {
        lead.caveat = `页面把这条标到 ${lead.labeledEnd}，按该日期已经结束。`;
        closed.push(lead);
      } else {
        lead.caveat = `页面把这条标到 ${lead.labeledEnd}。这是页面上的日期，去之前仍要打开原文。`;
        still.push(lead);
      }
      continue;
    }
    const end = lead.excerpt.match(/[至到]\s*(20\d{2})年(\d{1,2})月(\d{1,2})日/);
    if (!end) {
      still.push(lead);
      continue;
    }
    const endIso = `${end[1]}-${end[2].padStart(2, "0")}-${end[3].padStart(2, "0")}`;
    if (endIso < today) {
      lead.caveat = `正文写明活动到 ${endIso}，按该日期已经结束。`;
      closed.push(lead);
    } else {
      lead.caveat = `正文写明活动到 ${endIso}。结束前仍要打开原文核对门店和条件。`;
      still.push(lead);
    }
  }

  return { checkedAt: now.toISOString(), fetches, usable: still, closed, endorsements, failures, notes };
}

export async function readCollectCache(): Promise<CollectReport | null> {
  try {
    const raw = await fs.readFile(CACHE_PATH, "utf8");
    return JSON.parse(raw) as CollectReport;
  } catch {
    return null;
  }
}

export async function writeCollectCache(report: CollectReport) {
  await fs.mkdir(path.dirname(CACHE_PATH), { recursive: true });
  await fs.writeFile(CACHE_PATH, JSON.stringify(report, null, 2), "utf8");
}
