"use client";

import { useEffect, useState } from "react";
import { SiteNav } from "@/components/site-nav";
import { SUBMISSIONS_KEY, type Submission } from "@/lib/storage";

export default function ReviewPage() {
  const [items, setItems] = useState<Submission[] | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SUBMISSIONS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      setItems(Array.isArray(parsed) ? parsed : []);
    } catch {
      setItems([]);
    }
  }, []);

  return (
    <main>
      <SiteNav />
      <div className="prose">
        <p className="kicker">PENDING REVIEW</p>
        <h1>待审线索</h1>
        <p>这些链接只保存在本机浏览器，不会进入公开活动列表，也不会被服务器抓取。</p>
        {items === null && <p>正在读取本机队列。</p>}
        {items !== null && items.length === 0 && <div className="empty"><h3>队列是空的</h3><p>提交公开活动链接后，会先停在这里。</p></div>}
        {items?.map((item) => (
          <article className="card" key={item.id}>
            <div className="card-top">
              <span className="eyebrow">待审核</span>
              <span className="status pending">不公开</span>
            </div>
            <h3><a href={item.url} target="_blank" rel="noreferrer">{item.url}</a></h3>
            {item.notes && <p>{item.notes}</p>}
            <p className="muted">提交于 {new Date(item.createdAt).toLocaleString("zh-CN")}</p>
          </article>
        ))}
      </div>
    </main>
  );
}
