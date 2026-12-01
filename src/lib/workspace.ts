import { z } from "zod";

export const WORKSPACE_SCHEMA_VERSION = 1;

export const entitySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(["brand", "person", "organization"]),
  aliases: z.array(z.string()).default([]),
  regions: z.array(z.string()).default([]),
  interests: z.array(z.string()).default(["events", "endorsements"]),
  createdAt: z.string(),
});

export const sourceCandidateSchema = z.object({
  url: z.string().url().refine((value) => value.startsWith("https://"), "Only HTTPS sources are supported."),
  publisher: z.string().min(1),
  kind: z.enum(["official", "news", "calendar", "other"]),
  language: z.string().default(""),
  region: z.string().default(""),
  reason: z.string().min(1),
});

export const sourceSchema = sourceCandidateSchema.extend({
  id: z.string().min(1),
  entityId: z.string().min(1),
  enabled: z.boolean().default(true),
  addedAt: z.string(),
  lastCheckedAt: z.string().optional(),
  lastSuccessAt: z.string().optional(),
});

export const handoffSchema = z.object({
  schemaVersion: z.literal(WORKSPACE_SCHEMA_VERSION),
  entity: z.object({
    name: z.string().min(1),
    type: z.enum(["brand", "person", "organization"]),
    aliases: z.array(z.string()).default([]),
    regions: z.array(z.string()).default([]),
    interests: z.array(z.string()).default(["events", "endorsements"]),
  }),
  sources: z.array(sourceCandidateSchema),
});

export const findingSchema = z.object({
  id: z.string(),
  entityId: z.string(),
  sourceId: z.string(),
  title: z.string(),
  url: z.string().url(),
  summary: z.string(),
  regions: z.array(z.string()).default([]),
  regionBasis: z.enum(["content", "source", "unknown"]).default("unknown"),
  startAt: z.string().optional(),
  endAt: z.string().optional(),
  dateStatus: z.enum(["dated", "unknown"]),
  capturedAt: z.string(),
  status: z.enum(["upcoming", "ongoing", "recently-ended", "ended", "unknown-date"]),
  verification: z.enum(["unreviewed", "confirmed", "disputed", "expired"]),
});

export const dossierItemSchema = z.object({
  id: z.string(),
  entityId: z.string(),
  sourceId: z.string(),
  title: z.string(),
  url: z.string().url().refine((value) => value.startsWith("https://"), "Only HTTPS sources are supported."),
  summary: z.string(),
  kind: z.enum(["achievement", "reported-concern"]),
  evidenceStatus: z.enum(["official-record", "reported", "allegation", "response", "unverified"]),
  reviewStatus: z.enum(["needs-review", "checked", "disputed", "closed"]).default("needs-review"),
  eventAt: z.string().optional(),
  publishedAt: z.string().optional(),
  responseSummary: z.string().optional(),
  responseUrl: z.string().url().refine((value) => value.startsWith("https://"), "Only HTTPS sources are supported.").optional(),
  lastReviewedAt: z.string().optional(),
  capturedAt: z.string(),
});

export type Entity = z.infer<typeof entitySchema>;
export type Source = z.infer<typeof sourceSchema>;
export type SourceCandidate = z.infer<typeof sourceCandidateSchema>;
export type Finding = z.infer<typeof findingSchema>;
export type DossierItem = z.infer<typeof dossierItemSchema>;

export type Workspace = {
  schemaVersion: typeof WORKSPACE_SCHEMA_VERSION;
  entities: Entity[];
  sources: Source[];
  findings: Finding[];
  dossier: DossierItem[];
};

export const emptyWorkspace: Workspace = {
  schemaVersion: WORKSPACE_SCHEMA_VERSION,
  entities: [],
  sources: [],
  findings: [],
  dossier: [],
};

export function validateHandoff(raw: unknown) {
  return handoffSchema.safeParse(raw);
}

export function validateDossierImport(raw: unknown) {
  return z.object({
    schemaVersion: z.literal(WORKSPACE_SCHEMA_VERSION),
    entityName: z.string().min(1),
    items: z.array(dossierItemSchema.omit({ id: true, entityId: true, sourceId: true, capturedAt: true }).extend({
      sourceUrl: z.string().url().refine((value) => value.startsWith("https://"), "Only HTTPS sources are supported."),
      publisher: z.string().min(1),
      capturedAt: z.string().optional(),
      reviewStatus: dossierItemSchema.shape.reviewStatus.optional(),
      eventAt: z.string().optional(),
      responseSummary: z.string().optional(),
      responseUrl: z.preprocess((value) => value === "" ? undefined : value, dossierItemSchema.shape.responseUrl),
      lastReviewedAt: z.string().optional(),
    })),
  }).safeParse(raw);
}

export function investigationPromptForEntity(entity: Entity) {
  const regions = entity.regions;
  const regionalSources = regions.flatMap((region) => {
    if (["CN", "中国大陆", "Mainland China"].includes(region)) return ["国家及地方市场监督管理部门、消费者权益保护机构、法院与裁判文书、应急管理及产品召回通报、主流调查新闻媒体"];
    if (["HK", "香港", "Hong Kong"].includes(region)) return ["香港消费者委员会、香港海关、香港司法机构、相关行业监管机构、RTHK及有编辑责任的本地新闻媒体"];
    if (["MO", "澳门", "Macao", "Macau"].includes(region)) return ["澳门消费者委员会、澳门特区政府及司法机关、相关监管部门、本地新闻媒体"];
    if (["TW", "台湾", "Taiwan"].includes(region)) return ["行政院消费者保护处、公平交易委员会、司法院、食品药物管理署及有编辑责任的本地新闻媒体"];
    return ["对象所在地区的消费者保护、监管、司法、行业组织和有编辑责任的新闻媒体"];
  });
  return `请对以下关注对象进行公开资料调查，分别调查“可核实成果”和“具有公共/消费决策意义的争议或风险”。这不是活动搜索任务，不需要把公司主页作为争议发现的主要来源；公司声明只可作为当事方回应。

调查对象：${JSON.stringify({ name: entity.name, type: entity.type, aliases: entity.aliases, regions })}
建议来源方向：${[...new Set(regionalSources)].join("；")}

调查要求：
1. 使用对象名称、别名、品牌主体及地区词，分别检索成果、奖项/记录、监管处罚、法院案件、产品安全/召回、消费者问题、劳工/环境/商业行为及当事方回应。按对象类型选择适用主题，不强行凑条数。
2. 默认重点检查最近 36 个月；仍在持续的案件、重大历史事件、有效处罚和持续影响消费者判断的事项可纳入，并写清事件日期。
3. 优先使用监管机关、法院、赛事/奖项机构和原始调查报道。争议事项尽量找到两家相互独立的可靠来源，或一份权威官方记录。不得把转载数量当作独立来源数量。
4. 每项写明：发生了什么、对象是否为直接当事方、报道/指称/调查/裁决/处罚/结案等准确阶段、后续进展，以及对象回应或更正。区分事件日期和报道发布日期。
5. 只返回可打开的原文 HTTPS 链接。没有原始证据、只有匿名传闻、同名无法排除、或原文无法读取的项目不要作为事实导入；可放入 notes 供人工复核。
6. 即使没有找到合格资料，也不得声称对象“没有争议”或“没有风险”；在调查说明中报告检索范围、来源和时间，并标记为“本次检索未发现符合条件的记录”。

只返回符合 schemaVersion 1 的 JSON：{"schemaVersion":1,"entityName":"${entity.name}","items":[{"title":"中性标题","url":"https://原始资料链接","summary":"中性摘要，注明对象角色、事实/指称、当前阶段和限制","kind":"achievement|reported-concern","evidenceStatus":"official-record|reported|allegation|response|unverified","reviewStatus":"needs-review","eventAt":"YYYY-MM-DD","publishedAt":"YYYY-MM-DD","sourceUrl":"https://来源链接","publisher":"发布机构或媒体","responseSummary":"回应/更正摘要（如有）","responseUrl":"https://回应原文（如有）"}]}`;
}

export function handoffForEntity(entity: Entity) {
  return {
    schemaVersion: WORKSPACE_SCHEMA_VERSION,
    entity: {
      name: entity.name,
      type: entity.type,
      aliases: entity.aliases,
      regions: entity.regions,
      interests: entity.interests,
    },
    sources: [] as SourceCandidate[],
  };
}

export function promptForEntity(entity: Entity) {
  return `为以下关注对象查找可公开访问、适合人工确认的来源。优先官方网站、官方新闻稿、活动日历和可信媒体。不要绕过登录或访问限制。只返回符合 JSON schemaVersion 1 的 JSON，不要编造网址。\n\n对象：${JSON.stringify({ name: entity.name, type: entity.type, aliases: entity.aliases, regions: entity.regions, interests: entity.interests })}\n\n格式：{"schemaVersion":1,"entity":{"name":"...","type":"brand|person|organization","aliases":[],"regions":[],"interests":[]},"sources":[{"url":"https://...","publisher":"...","kind":"official|news|calendar|other","language":"...","region":"...","reason":"..."}]}`;
}

export function classifyFinding(dates: { startAt?: string; endAt?: string }, now = new Date()): Finding["status"] {
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const start = dates.startAt?.slice(0, 10);
  const end = dates.endAt?.slice(0, 10);
  if (!start && !end) return "unknown-date";
  if (start && today < start) return "upcoming";
  if (end && today > end) {
    const endTime = Date.parse(`${end}T00:00:00`);
    const todayTime = Date.parse(`${today}T00:00:00`);
    if (todayTime - endTime <= 30 * 24 * 60 * 60 * 1000) return "recently-ended";
    return "ended";
  }
  if (start || end) return "ongoing";
  return "unknown-date";
}

export function searchEntities(entities: Entity[], query: string) {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return entities;
  return entities.filter((entity) => [entity.name, ...entity.aliases, ...entity.regions].join(" ").toLocaleLowerCase().includes(needle));
}

export function searchFindings(findings: Finding[], entities: Entity[], query: string) {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return findings;
  const names = new Map(entities.map((entity) => [entity.id, `${entity.name} ${entity.aliases.join(" ")}`]));
  return findings.filter((finding) => `${finding.title} ${finding.summary} ${names.get(finding.entityId) || ""}`.toLocaleLowerCase().includes(needle));
}

export function filterFindings(findings: Finding[], entityId: string, region: string, sources: Source[]) {
  const regionsBySource = new Map(sources.map((source) => [source.id, source.region]));
  return findings.filter((finding) => {
    const findingRegions = finding.regions?.length ? finding.regions : [regionsBySource.get(finding.sourceId) || ""];
    return (!entityId || finding.entityId === entityId) && (!region || findingRegions.includes(region));
  });
}
