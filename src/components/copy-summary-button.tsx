"use client";

import { useState } from "react";

export function CopySummaryButton({ summary }: { summary: string }) {
  const [message, setMessage] = useState("");

  return (
    <div>
      <button
        className="primary"
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(summary);
            setMessage("已复制。摘要里包含限制和来源。");
          } catch {
            setMessage("复制失败，可以直接选中下面的摘要。");
          }
        }}
      >
        复制分享摘要
      </button>
      <pre className="summary">{summary}</pre>
      {message && <p className="muted">{message}</p>}
    </div>
  );
}
