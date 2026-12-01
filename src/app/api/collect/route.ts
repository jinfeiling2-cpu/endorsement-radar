import { NextResponse } from "next/server";
import { collectLeads, readCollectCache, writeCollectCache } from "@/lib/crawl/collect";

export const dynamic = "force-dynamic";

let running = false;

export async function GET() {
  return NextResponse.json({ error: "Legacy collector disabled. Use /api/refresh with manually confirmed sources." }, { status: 410 });
}

export async function POST() {
  return NextResponse.json({ error: "Legacy collector disabled. Use /api/refresh with manually confirmed sources." }, { status: 410 });
  if (running) return NextResponse.json({ error: "正在整理上一次结果，请稍等。" }, { status: 429 });
  running = true;
  try {
    const report = await collectLeads({ pauseMs: 400 });
    await writeCollectCache(report);
    return NextResponse.json(report);
  } catch (error: any) {
    const message = error instanceof Error ? error.message : "整理失败";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    running = false;
  }
}
