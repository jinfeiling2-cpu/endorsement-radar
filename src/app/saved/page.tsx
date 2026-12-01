"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SiteNav } from "@/components/site-nav";
import { participationLabel } from "@/lib/data";
import { repository } from "@/lib/repository";
import { BOOKMARKS_KEY } from "@/lib/storage";

export default function SavedPage() {
  const [ids, setIds] = useState<string[] | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      setIds(Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : []);
    } catch {
      setIds([]);
    }
  }, []);

  const saved = (ids ?? []).map((id) => repository.getEvent(id)).filter((event) => Boolean(event));

  return (
    <main>
      <SiteNav />
      <div className="prose">
        <p className="kicker">SAVED ON THIS DEVICE</p>
        <h1>我的收藏</h1>
        <p>收藏只存在这台浏览器里，刷新后还会在。清除站点数据后会消失。</p>
        {ids === null && <p>正在读取本机收藏。</p>}
        {ids !== null && saved.length === 0 && <div className="empty"><h3>还没有收藏</h3><p>打开一条活动后可以收藏。</p></div>}
        {saved.map((event) => event && (
          <article className="card" key={event.id}>
            <div className="card-top">
              <span className="eyebrow">{event.category}</span>
              <span className="status">{participationLabel(event)}</span>
            </div>
            <h3><Link href={`/events/${event.id}`}>{event.title}</Link></h3>
            <p>{event.participationRules.join("；")}</p>
          </article>
        ))}
      </div>
    </main>
  );
}
