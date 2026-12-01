import { NextResponse } from "next/server";
import { emptyWorkspace, entitySchema, sourceSchema, type Workspace } from "@/lib/workspace";
import { readWorkspace, writeWorkspace } from "@/lib/workspace-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await readWorkspace());
}

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid workspace." }, { status: 400 });
  const raw = body as Partial<Workspace>;
  if (raw.schemaVersion !== 1 || !Array.isArray(raw.entities) || !Array.isArray(raw.sources)
    || !Array.isArray(raw.findings) || !Array.isArray(raw.dossier)) {
    return NextResponse.json({ error: "Unsupported workspace format." }, { status: 400 });
  }
  const entities = raw.entities.map((item) => entitySchema.safeParse(item));
  const sources = raw.sources.map((item) => sourceSchema.safeParse(item));
  if (entities.some((item) => !item.success) || sources.some((item) => !item.success)) {
    return NextResponse.json({ error: "Invalid entity or source record." }, { status: 400 });
  }
  const entityIds = new Set(entities.flatMap((item) => item.success ? [item.data.id] : []));
  if (sources.some((item) => item.success && !entityIds.has(item.data.entityId))) {
    return NextResponse.json({ error: "A source refers to an unknown entity." }, { status: 400 });
  }
  const workspace = {
    schemaVersion: 1 as const,
    entities: entities.map((item) => item.success ? item.data : emptyWorkspace.entities[0]).filter(Boolean),
    sources: sources.map((item) => item.success ? item.data : emptyWorkspace.sources[0]).filter(Boolean),
    findings: raw.findings,
    dossier: raw.dossier,
  } as Workspace;
  await writeWorkspace(workspace);
  return NextResponse.json(workspace);
}
