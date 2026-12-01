"use client";

import { useState } from "react";
import { SiteNav } from "@/components/site-nav";
import { queueSubmission, SUBMISSIONS_KEY, type Submission } from "@/lib/storage";

function readQueue(): Submission[] {
  try {
    const raw = localStorage.getItem(SUBMISSIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function Submit() {
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const result = queueSubmission(readQueue(), { url, notes });
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(result.list));
    setMessage("已进入本机待审队列。我们不会直接公开用户提交的链接。");
    setUrl("");
    setNotes("");
  }

  return (
    <main>
      <SiteNav back />
      <div className="prose">
        <p className="kicker">SUBMIT A LEAD</p>
        <h1>提交一条活动线索</h1>
        <p>只提交公开可访问的活动页面。提交后先留在这台浏览器的待审队列，不会立即发布。</p>
        <form className="submit-form" onSubmit={submit}>
          <label>活动链接
            <input type="url" required value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/event" />
          </label>
          <label>补充说明（可选）
            <textarea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="你希望我们核实什么？" />
          </label>
          <button className="primary" type="submit">提交待审核</button>
          {message && <p className="notice">{message}</p>}
        </form>
      </div>
    </main>
  );
}
