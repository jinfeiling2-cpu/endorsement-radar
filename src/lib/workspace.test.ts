import { describe, expect, it } from "vitest";
import seed from "../../data/research-watchlist.json";
import research from "../../data/research-addon.json";
import retail from "../../data/retail-watchlist.json";
import retailSources from "../../data/retail-source-addon.json";
import { deriveActivityDates, isActivityCandidate, parseActivityCandidates } from "./refresh";
import { classifyFinding, filterFindings, investigationPromptForEntity, searchEntities, searchFindings, sourceSchema, validateDossierImport, validateHandoff, type Entity, type Finding } from "./workspace";

describe("AI handoff contract", () => {
  it("accepts versioned source lists and rejects unsafe protocols", () => {
    const base = { schemaVersion: 1, entity: { name: "Example", type: "brand", aliases: [], regions: ["Global"], interests: ["events"] }, sources: [] };
    expect(validateHandoff(base).success).toBe(true);
    expect(validateHandoff({ ...base, sources: [{ url: "javascript:alert(1)", publisher: "fake", kind: "other", reason: "test" }] }).success).toBe(false);
  });

  it("requires provenance fields for reputation dossier imports", () => {
    const row = { title: "Reported story", url: "https://news.example/story", summary: "A sourced summary", kind: "reported-concern", evidenceStatus: "reported", sourceUrl: "https://news.example/story", publisher: "Example News" };
    expect(validateDossierImport({ schemaVersion: 1, entityName: "Example", items: [row] }).success).toBe(true);
    expect(validateDossierImport({ schemaVersion: 1, entityName: "Example", items: [{ ...row, sourceUrl: "" }] }).success).toBe(false);
    expect(validateDossierImport({ schemaVersion: 1, entityName: "Example", items: [{ ...row, url: "javascript:alert(1)" }] }).success).toBe(false);
    expect(validateDossierImport({ schemaVersion: 1, entityName: "Example", items: [
      { ...row, evidenceStatus: "allegation" },
      { ...row, title: "Publisher records response", kind: "reported-concern", evidenceStatus: "response" },
    ] }).success).toBe(true);
  });

  it("accepts review lifecycle, event dates, and linked responses for public dossier records", () => {
    const row = { title: "Regulator notice", url: "https://news.example/story", summary: "A neutral sourced summary", kind: "reported-concern", evidenceStatus: "official-record", sourceUrl: "https://agency.example/notice", publisher: "Public Agency", reviewStatus: "checked", eventAt: "2026-04-10", publishedAt: "2026-04-12", responseSummary: "The company issued a correction.", responseUrl: "https://example.com/response" };
    expect(validateDossierImport({ schemaVersion: 1, entityName: "Example", items: [row] }).success).toBe(true);
    expect(validateDossierImport({ schemaVersion: 1, entityName: "Example", items: [{ ...row, responseUrl: "" }] }).success).toBe(true);
    expect(validateDossierImport({ schemaVersion: 1, entityName: "Example", items: [{ ...row, responseUrl: "javascript:alert(1)" }] }).success).toBe(false);
  });

  it("generates a regional investigation task separate from company-source activity refresh", () => {
    const entity: Entity = { id: "brand-1", name: "Example Brand", type: "brand", aliases: ["Example"], regions: ["CN", "HK"], interests: ["achievements", "reported-concerns"], createdAt: "2026-01-01" };
    const prompt = investigationPromptForEntity(entity);
    expect(prompt).toContain("不是活动搜索任务");
    expect(prompt).toContain("市场监督管理部门");
    expect(prompt).toContain("香港消费者委员会");
    expect(prompt).toContain("不得声称对象“没有争议”");
    expect(prompt).toContain("responseUrl");
  });
});

describe("activity date classification", () => {
  const now = new Date("2026-06-15T12:00:00Z");
  it("separates future, current, recent past, old past, and missing dates", () => {
    expect(classifyFinding({ startAt: "2026-07-01", endAt: "2026-07-05" }, now)).toBe("upcoming");
    expect(classifyFinding({ startAt: "2026-06-01", endAt: "2026-06-20" }, now)).toBe("ongoing");
    expect(classifyFinding({ endAt: "2026-06-10" }, now)).toBe("recently-ended");
    expect(classifyFinding({ endAt: "2026-05-01" }, now)).toBe("ended");
    expect(classifyFinding({}, now)).toBe("unknown-date");
  });

  it("keeps the full end date active through that local calendar day", () => {
    const endOfDay = new Date("2026-06-20T23:59:00");
    expect(classifyFinding({ startAt: "2026-06-01", endAt: "2026-06-20" }, endOfDay)).toBe("ongoing");
  });

  it("does not treat a publication date as an activity date", () => {
    expect(deriveActivityDates("麦当劳活动发布 2026.11.02")).toEqual({});
    expect(classifyFinding(deriveActivityDates("麦当劳活动发布 2026.11.02"), new Date("2026-11-28T12:00:00"))).toBe("unknown-date");
  });

  it("extracts explicit Chinese and ISO activity ranges", () => {
    expect(deriveActivityDates("本活动自2026年11月2日至2026年12月31日")).toEqual({ startAt: "2026-11-02", endAt: "2026-12-31" });
    expect(deriveActivityDates("Campaign: 2026-11-02 to 2026-12-31")).toEqual({ startAt: "2026-11-02", endAt: "2026-12-31" });
    expect(classifyFinding(deriveActivityDates("本活动自2026年11月2日至2026年12月31日"), new Date("2026-11-28T12:00:00"))).toBe("ongoing");
  });

  it("drops obvious corporate noise while retaining promotional activity leads", () => {
    expect(isActivityCandidate("薪酬福利成长体系")).toBe(false);
    expect(isActivityCandidate("关于停止特许经营商公开招募的声明")).toBe(false);
    expect(isActivityCandidate("6M白羽鸡健康养殖管理理念")).toBe(false);
    expect(isActivityCandidate("麦麦周末抽个放松时刻")).toBe(true);
    expect(isActivityCandidate("最新優惠")).toBe(false);
    expect(isActivityCandidate("【麥麥勁賞 全城至抵】", "麥當勞App用戶專享，每週送總值超過$200優惠券")).toBe(true);
    expect(isActivityCandidate("关于停止特许经营商公开招募的声明", "活动期间另有促销")).toBe(false);
  });
});

describe("seeded discovery search", () => {
  it("contains representative entities across the requested regions and searches aliases", () => {
    const entities = [...seed.entities, ...research.entities, ...retail.entities] as Entity[];
    expect(entities).toHaveLength(131);
    expect(new Set(entities.map((entity) => entity.id)).size).toBe(entities.length);
    expect(retail.entities.every((entity) => entity.type === "brand")).toBe(true);
    for (const region of ["CN", "HK", "MO", "TW"]) expect(entities.some((entity) => entity.regions.includes(region))).toBe(true);
    const allSources = [...seed.sources, ...research.sources, ...retailSources.sources];
    expect(allSources.every((source) => sourceSchema.safeParse(source).success)).toBe(true);
    expect([...seed.sources, ...research.sources].every((source) => source.enabled === false)).toBe(true);
    expect(retailSources.sources).toHaveLength(11);
    expect(retailSources.sources.every((source) => source.enabled)).toBe(true);
    expect(new Set(allSources.map((source) => source.id)).size).toBe(allSources.length);
    const entityIds = new Set(entities.map((entity) => entity.id));
    const sourceIds = new Set(allSources.map((source) => source.id));
    for (const finding of research.findings) {
      expect(entityIds.has(finding.entityId)).toBe(true);
      expect(sourceIds.has(finding.sourceId)).toBe(true);
    }
    for (const item of research.dossier) {
      expect(entityIds.has(item.entityId)).toBe(true);
      expect(sourceIds.has(item.sourceId)).toBe(true);
    }
    expect(searchEntities(entities, "\u90d1\u94a6\u6587").map((item) => item.name)).toContain("Zheng Qinwen");
    expect(searchEntities(entities, "\u53f0\u79ef\u7535").map((item) => item.name)).toContain("TSMC");
    for (const [alias, name] of [["\u9ea6\u5f53\u52b3", "McDonald's"], ["\u80af\u5fb7\u57fa", "KFC"], ["\u5fc5\u80dc\u5ba2", "Pizza Hut"], ["\u661f\u5df4\u514b", "Starbucks"], ["\u559c\u8336", "HEYTEA"], ["\u4e00\u70b9\u70b9", "Yi Dian Dian"], ["\u8336\u767e\u9053", "ChaPanda"]]) {
      expect(searchEntities(entities, alias).map((item) => item.name)).toContain(name);
    }
  });

  it("extracts dated and undated activity leads from a public event listing fixture", () => {
    const source = sourceSchema.parse(research.sources.find((item) => item.id === "source-macau-gov-events"));
    const html = '<article><a href="/event/winter-festival"><h2>Light Up Macao Winter Festival</h2></a><p>2026-12-05 to 2026-12-31</p></article><article><a href="/event/open-day"><h2>Community Sports Open Day</h2></a><p>Details will be announced soon.</p></article>';
    const rows = parseActivityCandidates(source, html, new Date("2026-11-26T00:00:00Z"));
    expect(rows).toHaveLength(2);
    expect(rows[0].status).toBe("upcoming");
    expect(rows[0].url).toContain("gov.mo/event/winter-festival");
    expect(rows[1].status).toBe("unknown-date");
  });

  it("continues past navigation links to find promotions later in a long brand page", () => {
    const source = sourceSchema.parse(retailSources.sources.find((item) => item.id === "source-mcd-cn-retail"));
    const navigation = Array.from({ length: 40 }, (_, index) => `<a href="/nav/${index}">品牌导航栏目 ${index}</a>`).join("");
    const html = `${navigation}<article><a href="/news/20261118-Mai-Mai-Weekend"><h2>麦麦周末小卡上新！抽个「放松时刻」！</h2></a><p>麦当劳中国大陆优惠活动</p></article>`;
    const rows = parseActivityCandidates(source, html, new Date("2026-11-30T00:00:00Z"));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ title: "麦麦周末小卡上新！抽个「放松时刻」！", regions: ["CN"], regionBasis: "content" });
  });

  it("searches activity headlines, summaries, and linked entity names", () => {
    const entity: Entity = { id: "p1", name: "Zheng Qinwen", type: "person", aliases: ["\u90d1\u94a6\u6587"], regions: ["CN"], interests: ["events"], createdAt: "2026-01-01" };
    const finding: Finding = { id: "f1", entityId: "p1", sourceId: "s1", title: "China Open tennis", url: "https://example.org/open", summary: "Tournament entry", regions: ["CN"], regionBasis: "source", startAt: "2026-11-20", endAt: "2026-11-28", dateStatus: "dated", capturedAt: "2026-11-26T00:00:00Z", status: "ongoing", verification: "unreviewed" };
    expect(searchFindings([finding], [entity], "China Open")).toHaveLength(1);
    expect(searchFindings([finding], [entity], "\u90d1\u94a6\u6587")).toHaveLength(1);
  });

  it("combines entity and region filters", () => {
    const rows: Finding[] = [
      { id: "f0", entityId: "mcd", sourceId: "cn", title: "Mainland offer", url: "https://example.org/cn", summary: "", regions: ["CN"], regionBasis: "source", dateStatus: "unknown", capturedAt: "2026-01-01", status: "unknown-date", verification: "unreviewed" },
      { id: "f1", entityId: "mcd", sourceId: "hk", title: "Hong Kong offer", url: "https://example.org/hk", summary: "", regions: ["HK"], regionBasis: "source", dateStatus: "unknown", capturedAt: "2026-01-01", status: "unknown-date", verification: "unreviewed" },
      { id: "f2", entityId: "other", sourceId: "multi", title: "Regional offer", url: "https://example.org/multi", summary: "", regions: ["HK", "MO"], regionBasis: "content", dateStatus: "unknown", capturedAt: "2026-01-01", status: "unknown-date", verification: "unreviewed" },
    ];
    const sources = [
      { id: "cn", entityId: "mcd", url: "https://example.org/cn", publisher: "CN", kind: "official" as const, language: "", region: "CN", reason: "test", enabled: true, addedAt: "2026-01-01" },
      { id: "hk", entityId: "mcd", url: "https://example.org/hk", publisher: "HK", kind: "official" as const, language: "", region: "HK", reason: "test", enabled: true, addedAt: "2026-01-01" },
      { id: "multi", entityId: "other", url: "https://example.org/multi", publisher: "Multi", kind: "official" as const, language: "", region: "CN", reason: "test", enabled: true, addedAt: "2026-01-01" },
    ];
    expect(filterFindings(rows, "mcd", "HK", sources).map((item) => item.id)).toEqual(["f1"]);
    expect(filterFindings(rows, "", "MO", sources).map((item) => item.id)).toEqual(["f2"]);
    expect(filterFindings([{ ...rows[0], regions: [] }], "", "CN", sources).map((item) => item.id)).toEqual(["f0"]);
  });

  it("records the market from activity copy while falling back to its source market", () => {
    const source = sourceSchema.parse({ id: "hk", entityId: "mcd", url: "https://example.org/hk", publisher: "McDonald's Hong Kong", kind: "official", language: "zh-Hant", region: "HK", reason: "official", enabled: true, addedAt: "2026-01-01" });
    const rows = parseActivityCandidates(source, '<article><a href="/offer"><h2>麥麥勁賞 全城至抵</h2></a><p>麥當勞App用戶專享，每週送總值超過$200優惠券</p></article>');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ regions: ["HK"], regionBasis: "source" });
  });

  it("extracts dates and market from JSON-LD event data on rendered pages", () => {
    const source = sourceSchema.parse({ id: "cn", entityId: "brand", url: "https://example.org/", publisher: "Official", kind: "official", language: "zh-Hans", region: "CN", reason: "official", enabled: true, addedAt: "2026-01-01" });
    const html = '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Event","name":"Winter Festival","url":"/winter","description":"Hong Kong winter festival","startDate":"2026-12-05T10:00:00+08:00","endDate":"2026-12-31T22:00:00+08:00","location":{"address":{"addressLocality":"Hong Kong"}}}</script>';
    const rows = parseActivityCandidates(source, html, new Date("2026-11-29T00:00:00Z"));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ startAt: "2026-12-05", endAt: "2026-12-31", status: "upcoming", regions: ["HK"], regionBasis: "content" });
  });

  it("uses named campaign collection slugs when official storefront buttons have generic text", () => {
    const source = sourceSchema.parse(retailSources.sources.find((item) => item.id === "source-starbucks-hk-storefront"));
    const rows = parseActivityCandidates(source, '<div class="banner"><img title="Snowman banner"><a href="/collections/snowman-s-amazing-day-%E9%9B%AA%E4%BA%BA%E5%A4%A2%E5%B9%BB%E5%A5%87%E9%81%87%E6%97%A5">SHOP NOW 立即選購</a></div>');
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toContain("snowman");
    expect(rows[0].regions).toEqual(["HK"]);
  });
});
