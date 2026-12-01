import { NextResponse } from "next/server";
import { readWorkspace, writeWorkspace } from "@/lib/workspace-store";
import { refreshWorkspace } from "@/lib/refresh";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const current = await readWorkspace();
  if (!current.sources.some((source) => source.enabled)) {
    return NextResponse.json({ error: "Add and confirm at least one source before refreshing." }, { status: 400 });
  }
  const result = await refreshWorkspace(current);
  await writeWorkspace(result.workspace);
  return NextResponse.json({ checkedAt: result.checkedAt, errors: result.errors, workspace: result.workspace });
}
