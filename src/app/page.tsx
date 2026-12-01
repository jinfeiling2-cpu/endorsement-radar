"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SiteNav } from "@/components/site-nav";
import { valueLabel } from "@/lib/labels";
import { participationLabel, type Event } from "@/lib/data";
import { repository } from "@/lib/repository";
import { Dashboard } from "@/components/dashboard";

function Card({ event }: { event: Event }) {
  const people = repository.relatedPeople(event).map((person) => person.name).join("、");
  const brands = repository.relatedBrands(event).map((brand) => brand.name).join("、");
  const label = participationLabel(event);
  const ended = label === "已结束";
  return (
    <article className="card">
      <div className="card-top">
        <span className="eyebrow">{event.category}</span>
        <span className={`status ${ended ? "expired" : event.verificationStatus}`}>{label}</span>
      </div>
      <h3><Link href={`/events/${event.id}`}>{event.title}</Link></h3>
      <p className="muted">{people} · {brands}</p>
      <p>{event.description}</p>
      <div className="meta">
        <span>地点 {event.regions.join(" / ")}</span>
        <span>{event.startAt ? new Date(event.startAt).toLocaleDateString("zh-CN") : "时间待确认"}</span>
      </div>
      <div className="chips">{event.valueDimensions.map((item) => <span key={item}>{valueLabel(item)}</span>)}</div>
      {event.demo && <small className="demo">演示数据 · 请以来源页面为准</small>}
    </article>
  );
}

export default function Home() {
  return <Dashboard />;
  // Kept temporarily while the old catalogue view is being retired.
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [region, setRegion] = useState("");
  const [onlyFree, setOnlyFree] = useState(false);
  const [expiringSoon, setExpiringSoon] = useState(false);
  const results = useMemo(
    () => repository.listEvents({ q, category, region, onlyFree, expiringSoon }),
    [q, category, region, onlyFree, expiringSoon],
  );
  const matchedPeople = q ? repository.searchPeople(q) : [];
  const matchedBrands = q ? repository.searchBrands(q) : [];

  return (
    <main>
      <SiteNav />
      <section className="hero">
        <p className="kicker">消费者优先 · 证据先行</p>
        <h1>看懂代言，<em>再决定</em>要不要参与。</h1>
        <p className="lead">找到活动，核实来源，理解你能获得什么，以及需要付出什么。</p>
        <form className="search" onSubmit={(event) => event.preventDefault()}>
          <input aria-label="搜索人物、品牌或活动" value={q} onChange={(event) => setQ(event.target.value)} placeholder="搜索人物、品牌、活动关键词" />
          <button>搜索</button>
        </form>
        <div className="quick">
          <span>试试：</span>
          {["王楚钦", "孙颖莎", "安踏", "林知夏"].map((item) => (
            <button key={item} type="button" onClick={() => setQ(item)}>{item}</button>
          ))}
        </div>
        <Link className="primary cta" href="/collect">一键整理官网线索</Link>
      </section>
      <section className="workspace">
        <aside>
          <div className="filter-title">筛选结果 <span>{results.length}</span></div>
          <label>活动类别
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">全部类别</option>
              {["优惠", "体验", "公益", "学习", "社交"].map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label>地区
            <select value={region} onChange={(event) => setRegion(event.target.value)}>
              <option value="">全部地区</option>
              {["上海", "北京"].map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={onlyFree} onChange={(event) => setOnlyFree(event.target.checked)} /> 只看低消费/不强制购买</label>
          <label className="check"><input type="checkbox" checked={expiringSoon} onChange={(event) => setExpiringSoon(event.target.checked)} /> 即将到期（14天内）</label>
          <button className="clear" type="button" onClick={() => { setQ(""); setCategory(""); setRegion(""); setOnlyFree(false); setExpiringSoon(false); }}>清除筛选</button>
        </aside>
        <div className="results">
          <div className="results-head">
            <div>
              <p className="kicker">当前可见活动</p>
              <h2>{q ? `“${q}”的搜索结果` : "最近值得了解的活动"}</h2>
            </div>
            <span className="live-note">官网记录核对日期：2026-10-30</span>
          </div>
          {(matchedPeople.length > 0 || matchedBrands.length > 0) && (
            <div className="hit-row">
              {matchedPeople.map((person) => <Link className="hit" key={person.id} href={`/people/${person.id}`}>{person.name}</Link>)}
              {matchedBrands.map((brand) => <Link className="hit" key={brand.id} href={`/brands/${brand.id}`}>{brand.name}</Link>)}
            </div>
          )}
          {results.length ? results.map((event) => <Card key={event.id} event={event} />) : (
            <div className="empty">
              <h3>没有找到匹配活动</h3>
              <p>换一个人物、品牌或地区关键词。我们不会为了填满结果而编造活动。</p>
            </div>
          )}
        </div>
      </section>
      <footer>
        <span>Endorsement Radar · 演示数据与官网摘录分开标注</span>
        <span>信息仅供参考，参与前请核对官方规则</span>
      </footer>
    </main>
  );
}
