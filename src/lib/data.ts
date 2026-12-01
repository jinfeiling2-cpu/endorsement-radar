import { z } from "zod";
import { statusLabel } from "./labels";

export const VerificationStatus = z.enum(["verified", "pending", "conflicting", "expired", "withdrawn"]);
export const sourceSchema = z.object({
  id: z.string(),
  url: z.string().url(),
  publisher: z.string(),
  publishedAt: z.string().optional(),
  capturedAt: z.string(),
  sourceType: z.enum(["official", "news", "community"]),
  excerpt: z.string().optional(),
  accessRights: z.string(),
});
export const personSchema = z.object({
  id: z.string(),
  name: z.string(),
  aliases: z.array(z.string()),
  field: z.string(),
  officialUrls: z.array(z.string().url()),
});
export const brandSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  officialUrls: z.array(z.string().url()),
});
export const eventSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  personIds: z.array(z.string()),
  brandIds: z.array(z.string()),
  category: z.enum(["优惠", "体验", "公益", "学习", "社交"]),
  startAt: z.string().optional(),
  endAt: z.string().optional(),
  timezone: z.string().optional(),
  regions: z.array(z.string()),
  participationRules: z.array(z.string()),
  sourceIds: z.array(z.string()),
  verificationStatus: VerificationStatus,
  lastCheckedAt: z.string().optional(),
  costNotes: z.array(z.string()),
  riskFlags: z.array(z.string()),
  valueDimensions: z.array(z.string()),
  valueExplanation: z.string(),
  demo: z.boolean(),
});
export const endorsementSchema = z.object({
  id: z.string(),
  personId: z.string(),
  brandId: z.string(),
  type: z.string(),
  startedAt: z.string().optional(),
  endedAt: z.string().optional(),
  status: VerificationStatus,
  sourceIds: z.array(z.string()),
  verifiedAt: z.string().optional(),
  notes: z.string().optional(),
  demo: z.boolean(),
});

export type Person = z.infer<typeof personSchema>;
export type Brand = z.infer<typeof brandSchema>;
export type Event = z.infer<typeof eventSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type Endorsement = z.infer<typeof endorsementSchema>;

export const sources: Source[] = [
  {
    id: "src-official",
    url: "https://example.com/demo/event",
    publisher: "演示官方渠道",
    capturedAt: "2026-10-01",
    sourceType: "official",
    excerpt: "这是用于演示证据链的示例来源。",
    accessRights: "演示数据，不代表真实活动",
  },
];

export const people: Person[] = [
  {
    id: "p-1",
    name: "林知夏",
    aliases: ["知夏"],
    field: "运动与公益",
    officialUrls: ["https://example.com/demo/person"],
  },
  {
    id: "p-2",
    name: "周予安",
    aliases: ["予安", "阿予"],
    field: "音乐",
    officialUrls: ["https://example.com/demo/person-2"],
  },
];

export const brands: Brand[] = [
  {
    id: "b-1",
    name: "向野咖啡",
    category: "生活方式",
    officialUrls: ["https://example.com/demo/brand"],
  },
  {
    id: "b-2",
    name: "远岸运动",
    category: "运动户外",
    officialUrls: ["https://example.com/demo/brand-2"],
  },
];

export const endorsements: Endorsement[] = [
  {
    id: "en-demo-1",
    personId: "p-1",
    brandId: "b-1",
    type: "演示合作",
    status: "verified",
    sourceIds: ["src-official"],
    verifiedAt: "2026-10-08",
    notes: "虚构关系，用来检查人物页和品牌页。",
    demo: true,
  },
  {
    id: "en-demo-2",
    personId: "p-1",
    brandId: "b-2",
    type: "演示合作",
    status: "pending",
    sourceIds: ["src-official"],
    notes: "虚构关系，合作是否仍有效未确认。",
    demo: true,
  },
  {
    id: "en-demo-3",
    personId: "p-2",
    brandId: "b-2",
    type: "演示合作",
    status: "verified",
    sourceIds: ["src-official"],
    verifiedAt: "2026-10-08",
    notes: "同一个人可以对应多个品牌，同一品牌也可以对应多个人。",
    demo: true,
  },
];

export const events: Event[] = [
  {
    id: "e-1",
    title: "向野咖啡 × 林知夏 周末公益体验",
    description: "以线下体验和公益捐赠为主题的演示活动。",
    personIds: ["p-1"],
    brandIds: ["b-1"],
    category: "公益",
    startAt: "2026-10-18T10:00:00+08:00",
    endAt: "2026-10-18T17:00:00+08:00",
    timezone: "Asia/Shanghai",
    regions: ["上海"],
    participationRules: ["需提前预约", "名额有限", "不强制消费"],
    sourceIds: ["src-official"],
    verificationStatus: "verified",
    lastCheckedAt: "2026-10-08",
    costNotes: ["交通和时间成本需自行承担"],
    riskFlags: ["以官方页面最终规则为准"],
    valueDimensions: ["public", "experiential", "social"],
    valueExplanation: "可能带来线下体验与公益参与价值；这不是现金收益承诺。",
    demo: true,
  },
  {
    id: "e-2",
    title: "远岸运动装备体验日",
    description: "展示装备试用和社群活动规则的演示条目。",
    personIds: ["p-1", "p-2"],
    brandIds: ["b-2"],
    category: "体验",
    startAt: "2026-09-20T09:00:00+08:00",
    endAt: "2026-09-20T16:00:00+08:00",
    timezone: "Asia/Shanghai",
    regions: ["北京", "上海"],
    participationRules: ["需预约", "部分城市开放"],
    sourceIds: ["src-official"],
    verificationStatus: "expired",
    lastCheckedAt: "2026-09-01",
    costNotes: ["可能产生交通成本"],
    riskFlags: ["活动已结束"],
    valueDimensions: ["experiential", "learning"],
    valueExplanation: "提供一次体验和学习机会；活动已结束，不应视为可报名。",
    demo: true,
  },
  {
    id: "e-3",
    title: "远岸运动社区跑步分享会",
    description: "用于演示“即将到期”筛选的虚构活动。",
    personIds: ["p-2"],
    brandIds: ["b-2"],
    category: "学习",
    startAt: "2026-11-01T09:00:00+08:00",
    endAt: "2026-11-06T18:00:00+08:00",
    timezone: "Asia/Shanghai",
    regions: ["上海"],
    participationRules: ["免费参观", "需提前预约"],
    sourceIds: ["src-official"],
    verificationStatus: "pending",
    lastCheckedAt: "2026-10-08",
    costNotes: ["演示数据，没有真实名额"],
    riskFlags: ["不要当成真实报名信息"],
    valueDimensions: ["learning", "social"],
    valueExplanation: "这是一条即将到期的演示记录，用来检查筛选，不代表真实活动。",
    demo: true,
  },
];

export function eventStatus(event: Pick<Event, "endAt">, now = new Date()): "upcoming" | "ended" | "unknown" {
  if (!event.endAt) return "unknown";
  return new Date(event.endAt) < now ? "ended" : "upcoming";
}

export function isExpiringSoon(event: Pick<Event, "endAt">, now = new Date(), withinDays = 14) {
  if (!event.endAt) return false;
  const end = new Date(event.endAt).getTime();
  const current = now.getTime();
  if (Number.isNaN(end) || end < current) return false;
  return end - current <= withinDays * 24 * 60 * 60 * 1000;
}

export function participationLabel(event: Event, now = new Date()) {
  const life = eventStatus(event, now);
  if (life === "ended") return "已结束";
  if (life === "unknown") return "结束时间未确认";
  return statusLabel(event.verificationStatus);
}

function personTerms(ids: string[], catalog: Person[]) {
  return ids.flatMap((id) => {
    const person = catalog.find((item) => item.id === id);
    return person ? [person.name, ...person.aliases] : [];
  });
}

function brandTerms(ids: string[], catalog: Brand[]) {
  return ids.flatMap((id) => {
    const brand = catalog.find((item) => item.id === id);
    return brand ? [brand.name] : [];
  });
}

export function searchEvents(catalog: Event[], knownPeople: Person[], knownBrands: Brand[], query: string) {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return catalog;
  return catalog.filter((event) =>
    [
      event.title,
      event.description,
      ...event.regions,
      ...event.participationRules,
      ...personTerms(event.personIds, knownPeople),
      ...brandTerms(event.brandIds, knownBrands),
    ]
      .join(" ")
      .toLocaleLowerCase()
      .includes(q),
  );
}

export function searchPeople(catalog: Person[], query: string) {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return [];
  return catalog.filter((person) =>
    [person.name, person.field, ...person.aliases].join(" ").toLocaleLowerCase().includes(q),
  );
}

export function searchBrands(catalog: Brand[], query: string) {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return [];
  return catalog.filter((brand) => [brand.name, brand.category].join(" ").toLocaleLowerCase().includes(q));
}

export function searchAll(query: string) {
  return searchEvents(events, people, brands, query);
}

export function shareSummary(
  event: Event,
  linkedPeople: string[],
  linkedBrands: string[],
  linkedSources: { publisher: string; url: string }[],
) {
  const when = event.endAt
    ? `${event.startAt || "开始时间未确认"} 至 ${event.endAt}（${event.timezone || "时区未确认"}）`
    : "结束时间未确认";
  const lines = [
    event.title,
    `人物：${linkedPeople.join("、") || "未关联"}`,
    `品牌：${linkedBrands.join("、") || "未关联"}`,
    `是否可参与：${participationLabel(event)}`,
    `核实：${statusLabel(event.verificationStatus)}`,
    `时间：${when}`,
    `地区：${event.regions.join("、") || "未写明"}`,
    `限制：${event.participationRules.join("；") || "未写明"}`,
    "来源：",
    ...linkedSources.map((source) => `${source.publisher} ${source.url}`),
    event.demo ? "演示数据，不代表真实活动。" : "请以原始来源页面为准。",
  ];
  return lines.join("\n");
}

function isPrivateHost(host: string) {
  const normalized = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (normalized === "localhost" || normalized === "127.0.0.1" || normalized === "::1" || normalized.endsWith(".local")) {
    return true;
  }
  if (normalized.startsWith("10.") || normalized.startsWith("192.168.") || normalized.startsWith("169.254.")) return true;
  const match = /^172\.(\d+)\./.exec(normalized);
  if (!match) return false;
  const block = Number(match[1]);
  return block >= 16 && block <= 31;
}

export function safeSubmissionUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  try {
    const url = new URL(raw);
    if (!["http:", "https:"].includes(url.protocol)) return { ok: false, error: "仅支持 http/https 链接" };
    if (isPrivateHost(url.hostname)) return { ok: false, error: "不接受本机或内网地址" };
    return { ok: true, url: url.toString() };
  } catch {
    return { ok: false, error: "请输入有效链接" };
  }
}
