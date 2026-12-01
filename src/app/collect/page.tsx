"use client";

import { useEffect, useState } from "react";
import { SiteNav } from "@/components/site-nav";
import type { CollectReport } from "@/lib/crawl/collect";
import type { Lead } from "@/lib/crawl/extract";

const empty: CollectReport = { checkedAt: null as unknown as string, fetches: 0, usable: [], closed: [], endorsements: [], failures: [], notes: [] };

function Cards({ items, empty }: { items: Lead[]; empty?: string }) {
  if (!items.length) return <div className="empty"><h3>这次没有筛出条目</h3><p>{empty || "白名单页面里没有看到符合条件的新标题。"}</p></div>;
  return (
    <>
      {items.map((item) => (
        <article className="card" key={`${item.url}-${item.title}`}>
          <div className="card-top">
            <span className="eyebrow">{item.publisher}</span>
            <span className="status pending">待核对</span>
          </div>
          <h3><a href={item.url} target="_blank" rel="noreferrer">{item.title}</a></h3>
          <p className="muted">站点范围：{item.markets?.join("、") || "未写明"} · 正文地点：{item.places?.join("、") || "未写明"}</p>
          <p className="muted">{item.publishedAt || "发布日期未写明"} · 不进入首页</p>
          <p>{item.caveat}</p>
          {item.excerpt !== item.title && <p>{item.excerpt}</p>}
          <a href={item.url} target="_blank" rel="noreferrer">打开官网原文</a>
        </article>
      ))}
    </>
  );
}

export default function CollectPage() {
  const [report, setReport] = useState<CollectReport | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [hongKongOnly, setHongKongOnly] = useState(true);

  useEffect(() => {
    fetch("/api/collect")
      .then((response) => response.json())
      .then((data: CollectReport) => setReport(data.checkedAt ? data : { ...empty, checkedAt: "" }))
      .catch(() => setError("没有读到上次的整理结果。"));
  }, []);

  async function refresh() {
    setRunning(true);
    setError("");
    try {
      const response = await fetch("/api/collect", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "整理失败");
      setReport(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "整理失败");
    } finally {
      setRunning(false);
    }
  }

  const tagged = [report?.usable, report?.closed, report?.endorsements].flat().some((item) => item?.placeFit);
  const narrow = hongKongOnly && tagged;
  const pick = (items: Lead[] = []) => narrow ? items.filter((item) => item.placeFit === "hongkong") : items;
  const usable = pick(report?.usable);
  const closed = pick(report?.closed);
  const endorsements = pick(report?.endorsements);
  const elsewhere = narrow
    ? [report?.usable, report?.closed, report?.endorsements].flat().filter((item) => item && item.placeFit !== "hongkong").length
    : 0;

  return (
    <main>
      <SiteNav />
      <div className="prose collect">
        <p className="kicker">ONE CLICK</p>
        <h1>一键整理官网线索</h1>
        <p>打开已经登记的官网。香港站点有麦当劳和华为；中国大陆站点有麦当劳、雀巢、海尔和安踏；On 是全球新闻室。正文没写地点时标成未写明。写明不含港澳台，或来自中国大陆官网的，不会当成香港能去的活动。</p>
        <button className="primary" type="button" onClick={refresh} disabled={running}>
          {running ? "正在打开官网…" : "一键整理"}
        </button>
        <button className="ghost" type="button" onClick={() => setHongKongOnly((value) => !value)}>
          {hongKongOnly ? "也看其他地区" : "只看香港去得了"}
        </button>
        {error && <p className="notice">{error}</p>}
        {report?.checkedAt && <p className="muted">上次整理：{new Date(report.checkedAt).toLocaleString("zh-CN")} · 打开 {report.fetches} 个页面</p>}
        {elsewhere > 0 && <p className="notice">另有 {elsewhere} 条来自中国大陆官网、全球新闻室，或正文写明不含港澳台。这些不能用来决定香港去哪。</p>}
        <h2>{narrow ? "香港去得了" : "可能还有用"}</h2>
        <Cards items={usable} empty={narrow ? "香港官网这次没有留下还能用的优惠标题。" : undefined} />
        {!!closed.length && (
          <>
            <h2>正文里已经写了结束日期</h2>
            <Cards items={closed} />
          </>
        )}
        <h2>代言与联动，待核对</h2>
        <Cards items={endorsements} empty={narrow ? "这次没有筛出香港能去的代言或联动。" : undefined} />
        {!!report?.failures.length && (
          <>
            <h2>没有打开的页面</h2>
            {report.failures.map((item) => <p key={item.url} className="muted">{item.url}：{item.error}</p>)}
          </>
        )}
        {report?.notes.map((note) => <p key={note} className="muted">{note}</p>)}
      </div>
    </main>
  );
}
