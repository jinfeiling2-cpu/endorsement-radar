import { describe, expect, it } from "vitest";
import { collectLeads } from "./collect";
import { classifyLead, describePlace, extractListing, shortExcerpt } from "./extract";
import { robotsAllows } from "./robots";

const html = `
<a href="https://www.mcdonalds.com.cn/news/news_list"><h4>热点更新</h4><time>2026.10.30</time></a>
<a href="https://www.mcdonalds.com.cn/news/20261022-free">
  <h4>程序员节快乐！赢免费巨无霸！</h4>
  <time>2026.10.22</time>
</a>
<a href="https://www.mcdonalds.com.cn/news/20261008-gd">
  <h4>麦当劳携手G-DRAGON开启亚洲多市场联动</h4>
  <time>2026.10.08</time>
</a>
<a href="https://www.mcdonalds.com.cn/news/20260330-star">
  <h4>麦当劳中国宣布汪苏泷为甜品代言人，推出三款全新甜品及系列活动</h4>
  <time>2026.06.26</time>
</a>
<a href="https://evil.example/news/secret"><h4>免费领取内幕优惠</h4><time>2026.10.28</time></a>
<a href="http://127.0.0.1/news/x"><h4>免费领取本地活动</h4><time>2026.10.28</time></a>
<a href="https://www.mcdonalds.com.cn/news/jobs"><h4>校园招聘启动</h4><time>2026.10.20</time></a>
`;

describe("whitelist collection", () => {
  const now = new Date("2026-10-30T12:00:00+08:00");

  it("keeps same-site listing cards and drops other hosts", () => {
    const items = extractListing(html, "https://www.mcdonalds.com.cn/news/news_list", ["www.mcdonalds.com.cn"]);
    expect(items.map((item) => item.title)).toContain("程序员节快乐！赢免费巨无霸！");
    expect(items.some((item) => item.url.includes("evil.example") || item.url.includes("127.0.0.1"))).toBe(false);
  });

  it("ranks a recent free offer as usable and an older endorsement as pending context", () => {
    const items = extractListing(html, "https://www.mcdonalds.com.cn/news/news_list", ["www.mcdonalds.com.cn"]);
    const leads = items.map((item) => classifyLead(item, "麦当劳中国官网", now)).filter((item) => item);
    expect(leads.find((item) => item?.title.includes("免费"))?.tier).toBe("usable");
    expect(leads.find((item) => item?.title.includes("汪苏泷"))?.tier).toBe("endorsement");
    expect(leads.every((item) => item?.verificationStatus === "pending")).toBe(true);
    expect(leads.some((item) => item?.title.includes("招聘"))).toBe(false);
  });

  it("obeys robots disallow and records a skipped page", async () => {
    const fetchImpl = async (input: string) => {
      const url = String(input);
      if (url.endsWith("/robots.txt")) {
        return new Response("User-agent: *\nDisallow: /news/\n", { status: 200 });
      }
      return new Response("should not fetch", { status: 200 });
    };
    const report = await collectLeads({
      fetchImpl: fetchImpl as typeof fetch,
      now,
      pauseMs: 0,
      sites: [{ id: "mcd", publisher: "麦当劳中国官网", markets: ["中国大陆"], kind: "news", indexes: ["https://www.mcdonalds.com.cn/news/news_list"] }],
    });
    expect(report.usable).toHaveLength(0);
    expect(report.failures[0].error).toContain("robots.txt");
  });

  it("moves an offer out of usable when the article states it already ended", async () => {
    const list = `<a href="https://www.mcdonalds.com.cn/news/free"><h4>程序员节快乐！赢免费巨无霸！</h4><time>2026.10.22</time></a>`;
    const detail = `<p>程序员节快乐！赢免费巨无霸！活动时间：2026年10月23日至2026年10月25日。</p>`;
    const fetchImpl = async (input: string) => {
      const url = String(input);
      if (url.endsWith("/robots.txt")) return new Response("User-agent: *\nDisallow:\n", { status: 200 });
      if (url.includes("/news/free")) return new Response(detail, { status: 200 });
      return new Response(list, { status: 200 });
    };
    const report = await collectLeads({
      fetchImpl: fetchImpl as typeof fetch,
      now,
      pauseMs: 0,
      sites: [{ id: "mcd", publisher: "麦当劳中国官网", markets: ["中国大陆"], kind: "news", indexes: ["https://www.mcdonalds.com.cn/news/news_list"] }],
    });
    expect(report.usable).toHaveLength(0);
    expect(report.closed[0].caveat).toContain("2026-10-25");
  });

  it("reads a date that sits beside the title link", () => {
    const haier = `<a href="//www.haier.com/about_haier/xinwen/20261013_295502.shtml" class="title"><span>海尔官宣孙颖莎成为全球品牌代言人</span></a><div class="date">2026-10-13</div>`;
    const on = `<a title="On and Roger Federer Bring a fan event to Shenzhen" href="/shenzhen"><img alt=""></a><h2>On and Roger Federer Bring a fan event to Shenzhen</h2><time datetime="2026-10-23T12:00:00.000Z">10/23/2026</time>`;
    const haierItems = extractListing(haier, "https://www.haier.com/about_haier/xinwen/", ["www.haier.com"]);
    const onItems = extractListing(on, "https://press.on-running.com/", ["press.on-running.com"]);
    expect(haierItems[0]).toMatchObject({ title: "海尔官宣孙颖莎成为全球品牌代言人", publishedAt: "2026-10-13" });
    expect(onItems[0]).toMatchObject({ title: "On and Roger Federer Bring a fan event to Shenzhen", publishedAt: "2026-10-23" });
    expect(classifyLead(haierItems[0], "海尔官网", now)?.tier).toBe("endorsement");
  });

  it("skips the site menu and keeps a later sentence", () => {
    const page = `<title>程序员节快乐！赢免费巨无霸！ | 热点更新 | 麦当劳官网</title><nav>&#xe627; 关于我们</nav><p>程序员节快乐！赢免费巨无霸！活动期间到店购买指定套餐可获赠。</p>`;
    expect(shortExcerpt(page, "程序员节快乐！赢")).toContain("到店购买");
    expect(shortExcerpt("<p>免费送！重塑好物「薯」标来啦！本活动自2026年10月24日至2026年10月25日。</p>", "免费送！重塑好物")).toBe("活动时间：2026年10月24日至2026年10月25日");
    expect(shortExcerpt("<p>早餐两件套￥9.9！请吃汉堡霸王餐！本活动自 2026 年 10 月 17 日至 2026 年 10 月 18 日。</p>", "早餐两件套")).toBe("活动时间：2026年10月17日至2026年10月18日");
    const nearer = "程序员节快乐！赢免费巨无霸！活动时间：2026年10月23日至2026年10月25日。本活动自2026年10月24日至2026年10月25日。";
    expect(shortExcerpt(nearer, "程序员节快乐！赢")).toBe("活动时间：2026年10月23日至2026年10月25日");
    expect(shortExcerpt("<title>程序员节快乐！赢免费巨无霸！ | 热点更新</title>", "程序员节快乐！赢")).toBe("");
  });

  it("keeps a Hong Kong offer whose button leaves the official site", () => {
    const html = `<h3><span>減$5 香烤雞翼套餐</span></h3><p>-優惠於早上11時至下午11時59分適用</p><a href="https://links.mcdonaldsapps.com/abc">了解更多</a>`;
    const items = extractListing(html, "https://www.mcdonalds.com.hk/latest-promotion/", ["www.mcdonalds.com.hk"], { fallbackToPage: true });
    expect(items[0]).toMatchObject({ title: "減$5 香烤雞翼套餐", url: "https://www.mcdonalds.com.hk/latest-promotion/" });
    const lead = classifyLead(items[0], "麦当劳香港官网", now, { markets: ["香港"], kind: "promotions" });
    expect(lead?.placeFit).toBe("hongkong");
    expect(lead?.excerpt).toContain("11時");
  });

  it("does not treat a mainland page that excludes Hong Kong as a Hong Kong trip", () => {
    const place = describePlace("仅在全国部分餐厅适用（不含港澳台地区餐厅）", ["中国大陆"]);
    expect(place.placeFit).toBe("excluded");
    expect(place.places).toContain("不含港澳台");
    expect(describePlace("新品上市", ["中国大陆"]).placeFit).toBe("excluded");
  });

  it("reads a dated Hong Kong banner", () => {
    const html = `<li data-start="2026-09-30 00:00:00" data-end="2026-10-31 23:59:59"><span class="ad-item-txt">訂購 WATCH GT 7 系列即送禮品，領取嘗鮮券即減 HK$200!</span><a href="https://consumer.huawei.com/hk/offer/watch">立即訂購</a></li>`;
    const items = extractListing(html, "https://consumer.huawei.com/hk/press/", ["consumer.huawei.com"]);
    expect(items[0]).toMatchObject({ labeledEnd: "2026-10-31", publishedAt: "2026-09-30" });
    expect(classifyLead(items[0], "华为香港官网", now, { markets: ["香港"], kind: "promotions" })?.tier).toBe("usable");
  });

  it("allows a news path when robots only blocks ajax", () => {
    const body = "User-agent: *\nDisallow: /ajaxs/\nDisallow: /api/\n";
    expect(robotsAllows(body, "/news/news_list")).toBe(true);
    expect(robotsAllows(body, "/ajaxs/get_date_rand")).toBe(false);
  });
});
