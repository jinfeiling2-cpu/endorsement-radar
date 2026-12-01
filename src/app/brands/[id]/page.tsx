import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteNav } from "@/components/site-nav";
import { statusLabel } from "@/lib/labels";
import { repository } from "@/lib/repository";

export default function BrandPage({ params }: { params: { id: string } }) {
  const brand = repository.getBrand(params.id);
  if (!brand) return notFound();
  const relations = repository.endorsementsForBrand(brand.id);
  const relatedEvents = repository.eventsForBrand(brand.id);

  return (
    <main>
      <SiteNav />
      <div className="detail">
        <Link className="back" href="/">← 返回活动列表</Link>
        <p className="kicker">{brand.category}</p>
        <h1>{brand.name}</h1>
        {brand.officialUrls.length > 0 && (
          <p>{brand.officialUrls.map((url) => <a className="inline-link" key={url} href={url} target="_blank" rel="noreferrer">官方页面</a>)}</p>
        )}
        <section>
          <h2>合作关系</h2>
          {relations.length === 0 && <p>还没有可展示的合作记录。</p>}
          {relations.map((item) => {
            const person = repository.getPerson(item.personId);
            return (
              <article className="card" key={item.id}>
                <div className="card-top">
                  <span className="eyebrow">{item.type}</span>
                  <span className={`status ${item.status}`}>{statusLabel(item.status)}</span>
                </div>
                <h3>{person ? <Link href={`/people/${person.id}`}>{person.name}</Link> : "人物未找到"}</h3>
                <p>{item.notes}</p>
                {item.demo && <small className="demo">演示数据</small>}
              </article>
            );
          })}
        </section>
        <section>
          <h2>相关活动</h2>
          {relatedEvents.length === 0 && <p>没有单独列出的消费者活动。</p>}
          {relatedEvents.map((event) => (
            <p key={event.id}><Link className="inline-link" href={`/events/${event.id}`}>{event.title}</Link></p>
          ))}
        </section>
      </div>
    </main>
  );
}
