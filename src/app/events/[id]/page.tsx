import Link from "next/link";
import { notFound } from "next/navigation";
import { BookmarkButton } from "@/components/bookmark-button";
import { CopySummaryButton } from "@/components/copy-summary-button";
import { SiteNav } from "@/components/site-nav";
import { eventStatus, shareSummary } from "@/lib/data";
import { statusLabel, valueLabel } from "@/lib/labels";
import { repository } from "@/lib/repository";

export default function EventPage({ params }: { params: { id: string } }) {
  const event = repository.getEvent(params.id);
  if (!event) return notFound();
  const people = repository.relatedPeople(event);
  const brands = repository.relatedBrands(event);
  const linkedSources = event.sourceIds
    .map((id) => repository.getSource(id))
    .filter((source): source is NonNullable<typeof source> => Boolean(source));
  const life = eventStatus(event);
  const summary = shareSummary(
    event,
    people.map((person) => person.name),
    brands.map((brand) => brand.name),
    linkedSources.map((source) => ({ publisher: source.publisher, url: source.url })),
  );

  return (
    <main>
      <SiteNav />
      <div className="detail">
        <Link className="back" href="/">← 返回活动列表</Link>
        <div className="detail-grid">
          <article>
            <div className="card-top">
              <span className="eyebrow">{event.category}</span>
              <span className={`status ${life === "ended" ? "expired" : event.verificationStatus}`}>
                {life === "ended" ? "已结束" : life === "unknown" ? "结束时间未确认" : statusLabel(event.verificationStatus)}
              </span>
            </div>
            <h1>{event.title}</h1>
            <p className="lead">{event.description}</p>
            {event.demo && <p className="notice">演示数据：这是用于验证产品流程的示例，不代表真实活动或商业承诺。</p>}
            {!event.demo && <p className="notice">这条记录摘自品牌或公司公开页面。没有写明的价格、库存和结束日期都标为未确认。</p>}
            <section className="facts">
              <h2>参与前先看清</h2>
              <div className="fact-grid">
                <div>
                  <b>时间</b>
                  <p>
                    {life === "ended" ? "活动已结束" : life === "unknown" ? "结束时间未确认" : "窗口尚未结束"}
                    {" · "}
                    {event.startAt ? new Date(event.startAt).toLocaleString("zh-CN") : "开始时间未确认"}
                    {event.endAt ? ` 至 ${new Date(event.endAt).toLocaleString("zh-CN")}` : ""}
                    {" · "}{event.timezone || "时区未知"}
                  </p>
                </div>
                <div><b>地区</b><p>{event.regions.join("、")}</p></div>
                <div><b>参与条件</b><p>{event.participationRules.join("；")}</p></div>
                <div><b>成本与风险</b><p>{[...event.costNotes, ...event.riskFlags].join("；")}</p></div>
                <div><b>核实状态</b><p>{statusLabel(event.verificationStatus)} · 最后核对 {event.lastCheckedAt || "未记录"}</p></div>
                <div><b>是否可参与</b><p>{life === "ended" ? "已结束，不要报名" : life === "unknown" ? "结束时间未确认，先打开原始来源" : "窗口尚未结束，仍要以来源页面为准"}</p></div>
              </div>
            </section>
            <section>
              <h2>这项活动可能带来的价值</h2>
              <p>{event.valueExplanation}</p>
              <div className="chips">{event.valueDimensions.map((item) => <span key={item}>{valueLabel(item)}</span>)}</div>
            </section>
            <section>
              <h2>关联人物与品牌</h2>
              <p>
                {people.map((person) => <Link className="inline-link" key={person.id} href={`/people/${person.id}`}>{person.name}</Link>)}
                {" "}
                {brands.map((brand) => <Link className="inline-link" key={brand.id} href={`/brands/${brand.id}`}>{brand.name}</Link>)}
              </p>
            </section>
          </article>
          <aside className="evidence">
            <h2>来源与核实</h2>
            <p className="muted">最后核对：{event.lastCheckedAt || "未记录"}</p>
            {linkedSources.map((source) => (
              <div className="source" key={source.id}>
                <b>{source.publisher}</b>
                <p>{source.excerpt}</p>
                <a href={source.url} target="_blank" rel="noreferrer">打开原始来源</a>
              </div>
            ))}
            <div className="action-stack">
              <BookmarkButton eventId={event.id} />
              <CopySummaryButton summary={summary} />
            </div>
          </aside>
        </div>
      </div>
      <footer><span>信息状态会变化，请以原始来源为准</span></footer>
    </main>
  );
}
