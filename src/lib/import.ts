import { z } from "zod";
import {
  brandSchema,
  endorsementSchema,
  eventSchema,
  personSchema,
  sourceSchema,
  type Brand,
  type Endorsement,
  type Event,
  type Person,
  type Source,
} from "./data";

const batchSchema = z.object({
  people: z.array(personSchema),
  brands: z.array(brandSchema),
  sources: z.array(sourceSchema.extend({ excerpt: z.string().min(1) })),
  endorsements: z.array(endorsementSchema),
  events: z.array(eventSchema),
});

export type OfficialBatch = {
  people: Person[];
  brands: Brand[];
  sources: Source[];
  endorsements: Endorsement[];
  events: Event[];
};

export function importOfficialBatch(raw: unknown): { ok: true; data: OfficialBatch } | { ok: false; error: string } {
  const parsed = batchSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "整批不发布：记录缺少来源链接、摘录或核实状态" };

  const sources = new Map(parsed.data.sources.map((source) => [source.id, source]));
  const personIds = new Set(parsed.data.people.map((person) => person.id));
  const brandIds = new Set(parsed.data.brands.map((brand) => brand.id));
  const reject = (error: string) => ({ ok: false as const, error });

  for (const source of parsed.data.sources) {
    if (!source.url || !source.excerpt?.trim()) return reject("整批不发布：来源缺少链接或摘录");
  }

  for (const record of [...parsed.data.events, ...parsed.data.endorsements]) {
    if (record.demo) return reject("整批不发布：官方批次不能包含演示记录");
    if (!record.sourceIds.length) return reject("整批不发布：记录没有来源");
    for (const sourceId of record.sourceIds) {
      const source = sources.get(sourceId);
      if (!source?.url || !source.excerpt?.trim()) return reject("整批不发布：来源缺少链接或摘录");
    }
  }

  for (const event of parsed.data.events) {
    if (event.personIds.some((id) => !personIds.has(id)) || event.brandIds.some((id) => !brandIds.has(id))) {
      return reject("整批不发布：活动引用了不存在的人物或品牌");
    }
  }

  for (const endorsement of parsed.data.endorsements) {
    if (!personIds.has(endorsement.personId) || !brandIds.has(endorsement.brandId)) {
      return reject("整批不发布：合作关系缺少人物或品牌");
    }
  }

  return { ok: true, data: parsed.data };
}
