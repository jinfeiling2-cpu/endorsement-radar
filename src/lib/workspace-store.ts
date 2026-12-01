import fs from "node:fs/promises";
import path from "node:path";
import { emptyWorkspace, type Entity, type Workspace } from "./workspace";
import sample from "../../data/research-watchlist.json";
import research from "../../data/research-addon.json";
import retail from "../../data/retail-watchlist.json";
import retailSources from "../../data/retail-source-addon.json";

const WORKSPACE_PATH = path.join(process.cwd(), "data", "personal-workspace.json");

function initialWorkspace(): Workspace {
  return {
    schemaVersion: 1,
    entities: [...sample.entities, ...research.entities, ...retail.entities] as Entity[],
    sources: [...sample.sources, ...research.sources, ...retailSources.sources] as Workspace["sources"],
    findings: research.findings as Workspace["findings"],
    dossier: research.dossier as Workspace["dossier"],
  };
}

export async function readWorkspace(): Promise<Workspace> {
  try {
    const parsed: unknown = JSON.parse(await fs.readFile(WORKSPACE_PATH, "utf8"));
    if (!parsed || typeof parsed !== "object" || (parsed as { schemaVersion?: unknown }).schemaVersion !== 1) {
      return initialWorkspace();
    }
    const value = parsed as Workspace;
    return {
      schemaVersion: 1,
      entities: Array.isArray(value.entities) ? value.entities : [],
      sources: Array.isArray(value.sources) ? value.sources : [],
      findings: Array.isArray(value.findings) ? value.findings : [],
      dossier: Array.isArray(value.dossier) ? value.dossier : [],
    };
  } catch {
    return initialWorkspace();
  }
}

export async function writeWorkspace(workspace: Workspace) {
  await fs.mkdir(path.dirname(WORKSPACE_PATH), { recursive: true });
  const temporary = `${WORKSPACE_PATH}.tmp`;
  await fs.writeFile(temporary, JSON.stringify(workspace, null, 2), "utf8");
  await fs.rename(temporary, WORKSPACE_PATH);
}
