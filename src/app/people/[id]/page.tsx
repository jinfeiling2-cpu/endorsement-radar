import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteNav } from "@/components/site-nav";
import { statusLabel } from "@/lib/labels";
import { repository } from "@/lib/repository";

export default function PersonPage({ params }: { params: { id: string } }) {
  const person = repository.getPerson(params.id);
  if (!person) return notFound();
  const relations = repository.endorsementsForPerson(person.id);
  const relatedEvents = repository.eventsForPerson(person.id);

  return (
    <main>
      <SiteNav />
      <div className="detail">
        <Link className="back" href="/">← 返回活动列表</Link>
        <p className="kicker">{person.field}</p>
        <h1>{person.name}</h1>
        {person.aliases.length > 0 && <p className="muted">也被称为：{person.aliases.join("、")}</p>}
        <section>
          <h2>合作关系</h2>
          {relations.length === 0 && <p>还没有可展示的合作记录。</p>}
          {relations.map((item) => {
            const brand = repository.getBrand(item.brandId);
            return (
              <article className="card" key={item.id}>
                <div className="card-top">
                  <span className="eyebrow">{item.type}</span>
                  <span className={`status ${item.status}`}>{statusLabel(item.status)}</span>
                </div>
                <h3>{brand ? <Link href={`/brands/${brand.id}`}>{brand.name}</Link> : "品牌未找到"}</h3>
                <p>{item.startedAt ? `官宣或开始：${item.startedAt}` : "开始日期未写明"}{item.endedAt ? ` · 结束：${item.endedAt}` : " · 结束日期未写明"}</p>
                {item.notes && <p>{item.notes}</p>}
                {item.demo && <small className="demo">演示数据</small>}
                {item.sourceIds.map((id) => {
                  const source = repository.getSource(id);
                  return source ? (
                    <p key={id}><a className="inline-link" href={source.url} target="_blank" rel="noreferrer">{source.publisher}</a></p>
                  ) : null;
                })}
              </article>
            );
          })}
        </section>
        <section>
          <h2>相关活动</h2>
          {relatedEvents.length === 0 && <p>没有可展示的消费者活动。上面的合作官宣不等于现在还能参与优惠。</p>}
          {relatedEvents.map((event) => (
            <p key={event.id}><Link className="inline-link" href={`/events/${event.id}`}>{event.title}</Link></p>
          ))}
        </section>
      </div>
    </main>
  );
}
