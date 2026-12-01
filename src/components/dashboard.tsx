"use client";

import { useEffect, useMemo, useState } from "react";
import { classifyFinding, dossierItemSchema, emptyWorkspace, filterFindings, handoffForEntity, investigationPromptForEntity, promptForEntity, searchEntities, searchFindings, sourceCandidateSchema, validateDossierImport, validateHandoff, type Entity, type Finding, type Source, type Workspace } from "@/lib/workspace";

const tabs = ["events", "sources", "dossier"] as const;
type Tab = (typeof tabs)[number];

function makeId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

async function save(next: Workspace) {
  const response = await fetch("/api/workspace", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(next) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "保存失败");
  return data as Workspace;
}

export function Dashboard() {
  const [workspace, setWorkspace] = useState<Workspace>(emptyWorkspace);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("events");
  const [query, setQuery] = useState("");
  const [selectedEntityId, setSelectedEntityId] = useState("");
  const [selectedRegion, setSelectedRegion] = useState("");
  const [entityListOpen, setEntityListOpen] = useState(false);
  const [entityTypeFilter, setEntityTypeFilter] = useState<"all" | Entity["type"]>("all");
  const [entitySort, setEntitySort] = useState<"name" | "type" | "sources">("name");
  const [name, setName] = useState("");
  const [type, setType] = useState<Entity["type"]>("brand");
  const [regions, setRegions] = useState("香港, 中国大陆");
  const [promptEntityId, setPromptEntityId] = useState("");
  const [handoffText, setHandoffText] = useState("");
  const [dossierText, setDossierText] = useState("");
  const [dossierEntityId, setDossierEntityId] = useState("");
  const [investigationPrompt, setInvestigationPrompt] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dateDrafts, setDateDrafts] = useState<Record<string, { startAt: string; endAt: string }>>({});
  const [pendingSources, setPendingSources] = useState<ReturnType<typeof sourceCandidateSchema.parse>[]>([]);
  const [pendingEntityId, setPendingEntityId] = useState("");

  useEffect(() => {
    fetch("/api/workspace").then((response) => response.json()).then((value) => setWorkspace(value)).catch(() => setError("无法读取本机工作区数据")).finally(() => setReady(true));
  }, []);

  const entityById = useMemo(() => new Map(workspace.entities.map((entity) => [entity.id, entity])), [workspace.entities]);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const matches = (value: string) => !normalizedQuery || value.toLocaleLowerCase().includes(normalizedQuery);
  const listedEntities = useMemo(() => {
    const filtered = searchEntities(workspace.entities, query).filter((entity) => entityTypeFilter === "all" || entity.type === entityTypeFilter);
    return [...filtered].sort((left, right) => {
      if (entitySort === "type") return left.type.localeCompare(right.type) || left.name.localeCompare(right.name, "zh-CN");
      if (entitySort === "sources") return workspace.sources.filter((source) => source.entityId === right.id).length - workspace.sources.filter((source) => source.entityId === left.id).length || left.name.localeCompare(right.name, "zh-CN");
      return left.name.localeCompare(right.name, "zh-CN");
    });
  }, [workspace.entities, workspace.sources, query, entitySort, entityTypeFilter]);
  const visibleFindings = filterFindings(searchFindings(workspace.findings, workspace.entities, query), selectedEntityId, selectedRegion, workspace.sources).filter((item) => item.status !== "ended");
  const listedSources = workspace.sources.filter((item) => matches(`${item.publisher} ${item.reason} ${item.url} ${entityById.get(item.entityId)?.name || ""}`));
  const listedDossier = workspace.dossier.filter((item) => matches(`${item.title} ${item.summary} ${entityById.get(item.entityId)?.name || ""}`));
  const searchEntityMatches = useMemo(() => searchEntities(workspace.entities, query), [workspace.entities, query]);
  const searchActivityMatches = useMemo(() => searchFindings(workspace.findings, workspace.entities, query).filter((item) => item.status !== "ended"), [workspace.findings, workspace.entities, query]);
  const enabledSources = workspace.sources.filter((source) => source.enabled);
  const checkedSources = enabledSources.filter((source) => source.lastSuccessAt);
  const sourceReadiness = enabledSources.length === 0 ? "empty" : checkedSources.length === enabledSources.length ? "ready" : "waiting";
  const groups = [
    ["进行中", visibleFindings.filter((item) => item.status === "ongoing")],
    ["即将开始", visibleFindings.filter((item) => item.status === "upcoming")],
    ["近期结束", visibleFindings.filter((item) => item.status === "recently-ended")],
    ["日期待确认", visibleFindings.filter((item) => item.status === "unknown-date")],
  ] as const;

  async function addEntity(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy(true); setError("");
    const entity: Entity = { id: makeId("entity"), name: name.trim(), type, aliases: [], regions: regions.split(",").map((item) => item.trim()).filter(Boolean), interests: ["events", "endorsements"], createdAt: new Date().toISOString() };
    try { const next = await save({ ...workspace, entities: [...workspace.entities, entity] }); setWorkspace(next); setName(""); setPromptEntityId(entity.id); setMessage("已添加关注对象。下一步可生成来源检索任务。"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "保存失败"); }
    finally { setBusy(false); }
  }

  async function removeEntity(entity: Entity) {
    if (!window.confirm(`确定删除“${entity.name}”及其来源、活动线索和公开资料吗？`)) return;
    setBusy(true); setError("");
    try {
      const sourceIds = new Set(workspace.sources.filter((source) => source.entityId === entity.id).map((source) => source.id));
      const next = await save({
        ...workspace,
        entities: workspace.entities.filter((item) => item.id !== entity.id),
        sources: workspace.sources.filter((source) => source.entityId !== entity.id),
        findings: workspace.findings.filter((finding) => finding.entityId !== entity.id && !sourceIds.has(finding.sourceId)),
        dossier: workspace.dossier.filter((item) => item.entityId !== entity.id && !sourceIds.has(item.sourceId)),
      });
      setWorkspace(next);
      if (selectedEntityId === entity.id) setSelectedEntityId("");
      if (promptEntityId === entity.id) setPromptEntityId("");
      setMessage(`已删除关注对象“${entity.name}”及其关联资料。`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "删除失败"); }
    finally { setBusy(false); }
  }

  function generatePrompt() {
    const entity = entityById.get(promptEntityId);
    if (!entity) return;
    setHandoffText(JSON.stringify(handoffForEntity(entity), null, 2));
    setMessage(promptForEntity(entity));
  }

  function inspectHandoff() {
    setError(""); setMessage(""); setPendingSources([]);
    try {
      const parsed = validateHandoff(JSON.parse(handoffText));
      if (!parsed.success) throw new Error("JSON 格式不符合来源清单 schemaVersion 1。");
      const entity = workspace.entities.find((item) => item.name.toLocaleLowerCase() === parsed.data.entity.name.toLocaleLowerCase());
      if (!entity || entity.type !== parsed.data.entity.type) throw new Error("清单中的对象名称和类型必须匹配本机已添加对象。");
      const candidates = parsed.data.sources.filter((item) => item.url.startsWith("https://"));
      if (!candidates.length) throw new Error("没有可导入的 HTTPS 来源。");
      const deduped = candidates.filter((candidate, index) => candidates.findIndex((item) => item.url === candidate.url) === index);
      setPendingEntityId(entity.id); setPendingSources(deduped);
      setMessage(`找到 ${deduped.length} 条 HTTPS 候选来源。检查列表后再确认导入。`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "无法读取来源清单"); }
  }

  async function confirmSources() {
    const now = new Date().toISOString();
    const existing = new Set(workspace.sources.map((item) => item.url));
    const additions: Source[] = pendingSources.filter((item) => !existing.has(item.url)).map((item) => ({ ...item, id: makeId("source"), entityId: pendingEntityId, enabled: true, addedAt: now }));
    setBusy(true);
    try { setWorkspace(await save({ ...workspace, sources: [...workspace.sources, ...additions] })); setPendingSources([]); setMessage(`已确认添加 ${additions.length} 条来源。采集仅在按下刷新后开始。`); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "保存来源失败"); }
    finally { setBusy(false); }
  }

  async function toggleSource(source: Source) {
    setBusy(true); setError("");
    try {
      setWorkspace(await save({ ...workspace, sources: workspace.sources.map((item) => item.id === source.id ? { ...item, enabled: !item.enabled } : item) }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "无法更新来源"); }
    finally { setBusy(false); }
  }

  async function updateFinding(finding: Finding, changes: Partial<Finding>) {
    setBusy(true); setError("");
    try {
      setWorkspace(await save({ ...workspace, findings: workspace.findings.map((item) => item.id === finding.id ? { ...item, ...changes } : item) }));
      return true;
    } catch (cause) { setError(cause instanceof Error ? cause.message : "无法保存线索审核结果。"); }
    finally { setBusy(false); }
    return false;
  }

  async function updateFindingDates(finding: Finding, startAt: string, endAt: string) {
    if (startAt && endAt && startAt > endAt) {
      setError("活动开始日期不能晚于结束日期。");
      return;
    }
    const dates = { startAt: startAt || undefined, endAt: endAt || undefined };
    if (await updateFinding(finding, { ...dates, dateStatus: startAt || endAt ? "dated" : "unknown", status: classifyFinding(dates) })) {
      setDateDrafts((drafts) => { const next = { ...drafts }; delete next[finding.id]; return next; });
    }
  }

  async function refresh() {
    setBusy(true); setError(""); setMessage("正在检查已确认来源…");
    try {
      const response = await fetch("/api/refresh", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "刷新失败");
      setWorkspace(result.workspace);
      setMessage(`检查完成：${new Date(result.checkedAt).toLocaleString()}。${result.errors.length ? `有 ${result.errors.length} 个来源暂时无法读取。` : ""}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "刷新失败"); }
    finally { setBusy(false); }
  }

  async function importDossier() {
    setError("");
    try {
      const parsed = validateDossierImport(JSON.parse(dossierText));
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const itemIndex = issue?.path[1];
        const field = issue?.path.slice(2).join(".") || issue?.path[0] || "资料";
        throw new Error(typeof itemIndex === "number" ? `第 ${itemIndex + 1} 条资料的 ${field} 字段无效：${issue.message}` : `资料摘要格式无效：${issue?.message || "请检查 schemaVersion 和字段格式。"}`);
      }
      const entity = workspace.entities.find((item) => item.name.toLocaleLowerCase() === parsed.data.entityName.toLocaleLowerCase());
      if (!entity) throw new Error("请先添加同名关注对象。");
      const nextSources = [...workspace.sources];
      const nextItems = parsed.data.items.map((item) => {
        let source = nextSources.find((row) => row.url === item.sourceUrl && row.entityId === entity.id);
        if (!source) {
          source = { id: makeId("source"), entityId: entity.id, url: item.sourceUrl, publisher: item.publisher, kind: "news", language: "", region: entity.regions[0] || "", reason: "公开资料摘要引用来源", enabled: false, addedAt: new Date().toISOString() };
          nextSources.push(source);
        }
        return dossierItemSchema.parse({ id: makeId("dossier"), entityId: entity.id, sourceId: source.id, title: item.title, url: item.url, summary: item.summary, kind: item.kind, evidenceStatus: item.evidenceStatus, reviewStatus: item.reviewStatus || "needs-review", eventAt: item.eventAt, publishedAt: item.publishedAt, responseSummary: item.responseSummary, responseUrl: item.responseUrl, lastReviewedAt: item.lastReviewedAt, capturedAt: item.capturedAt || new Date().toISOString() });
      });
      setWorkspace(await save({ ...workspace, sources: nextSources, dossier: [...nextItems, ...workspace.dossier] }));
      setDossierText(""); setMessage("资料已导入并标记为 AI 整理；请逐条打开来源核对原文。");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "无法导入资料摘要"); }
  }

  return <main className="radar-shell">
    <header className="masthead"><a className="brandmark" href="#top">RADAR<span>个人信息工作台</span></a><div className="local-badge"><i />本机运行 · 手动刷新</div></header>
    <section className="intro" id="top"><div><p className="kicker">YOUR WATCHLIST, YOUR SOURCES</p><h1>把关注变成<br /><em>可追溯的线索。</em></h1></div><div><p>集中管理关注对象、公开来源和活动线索。所有刷新与核实都由你控制。</p><input className="global-search" aria-label="搜索关注对象、来源和线索" placeholder="搜索人物、品牌、来源或活动线索" value={query} onChange={(event) => { setQuery(event.target.value); if (event.target.value.trim()) setEntityListOpen(true); }} />{query.trim() && <div className="search-summary"><span>找到 {searchEntityMatches.length} 个关注对象 · {searchActivityMatches.length} 条活动线索</span>{searchEntityMatches.slice(0, 6).map((entity) => <button type="button" key={entity.id} onClick={() => { setSelectedEntityId(entity.id); setEntityListOpen(true); setTab("events"); }}>{entity.name}</button>)}</div>}</div><div className="quick-guide" aria-label="快速开始"><b>快速开始</b><span>添加关注对象</span><span>导入并启用来源</span><span>检索活动，打开线索核实</span></div></section>
    <div className="dashboard-grid">
      <aside className="rail">
        <section className="panel add-panel"><p className="step">01 / WATCHLIST</p><h2>关注对象</h2><form onSubmit={addEntity}>
          <label>名称<input value={name} onChange={(event) => setName(event.target.value)} placeholder="品牌或人物名称" required /></label>
          <div className="fields-row"><label>类型<select value={type} onChange={(event) => setType(event.target.value as Entity["type"])}><option value="brand">品牌</option><option value="person">人物</option><option value="organization">机构 / 来源入口</option></select></label><label>地区<input value={regions} onChange={(event) => setRegions(event.target.value)} /></label></div>
          <button className="button dark" disabled={busy}>添加到清单 <span>↗</span></button>
        </form><p className="watchlist-hint">点击清单中的对象，可筛选其活动线索。</p><div className="entity-toolbar"><button type="button" className="list-toggle" onClick={() => setEntityListOpen((open) => !open)} aria-expanded={entityListOpen}>{entityListOpen ? "收起清单" : "展开清单"}<span>{workspace.entities.length}</span></button><select aria-label="按对象类型筛选" value={entityTypeFilter} onChange={(event) => setEntityTypeFilter(event.target.value as typeof entityTypeFilter)}><option value="all">全部类型</option><option value="brand">品牌</option><option value="person">人物</option><option value="organization">机构</option></select><select aria-label="对象排序方式" value={entitySort} onChange={(event) => setEntitySort(event.target.value as typeof entitySort)}><option value="name">按名称</option><option value="type">按类型</option><option value="sources">按来源数</option></select></div>{entityListOpen && <div className="entity-list">{listedEntities.map((entity) => <div className={`entity-pill ${selectedEntityId === entity.id ? "selected" : ""}`} key={entity.id}><button type="button" className="entity-select" aria-pressed={selectedEntityId === entity.id} onClick={() => { setSelectedEntityId(selectedEntityId === entity.id ? "" : entity.id); setTab("events"); }}><span className="entity-dot">{entity.type === "brand" ? "B" : entity.type === "person" ? "P" : "O"}</span><b>{entity.name}</b><small>{workspace.sources.filter((source) => source.entityId === entity.id).length} 来源</small></button><button type="button" className="entity-delete" aria-label={`删除${entity.name}`} onClick={() => removeEntity(entity)} disabled={busy}>删除</button></div>)}{ready && listedEntities.length === 0 && <p className="muted">没有匹配对象。</p>}</div>}</section>
        <section className="panel handoff-panel"><p className="step">02 / AI HANDOFF</p><h2>让 AI 找来源</h2><label>选择对象<select value={promptEntityId} onChange={(event) => setPromptEntityId(event.target.value)}><option value="">选择关注对象</option>{workspace.entities.map((entity) => <option key={entity.id} value={entity.id}>{entity.name}</option>)}</select></label><button className="button outline" onClick={generatePrompt} disabled={!promptEntityId}>生成 AI 任务说明</button><textarea aria-label="AI 任务说明" value={message.startsWith("为以下关注对象") ? message : ""} readOnly placeholder="复制任务说明交给支持联网搜索的 AI。" /><button className="button outline" onClick={() => navigator.clipboard?.writeText(message)} disabled={!message.startsWith("为以下关注对象")}>复制任务说明</button>
          <label className="import-label">粘贴 AI 返回的 JSON<textarea value={handoffText} onChange={(event) => setHandoffText(event.target.value)} placeholder={'{"schemaVersion":1,"entity":{...},"sources":[...]}'}/></label><button className="button orange" onClick={inspectHandoff}>校验并预览来源</button>
          {pendingSources.length > 0 && <div className="preview-list"><b>待确认来源 · {pendingSources.length}</b>{pendingSources.map((item) => <div className="preview-item" key={item.url}><strong>{item.publisher}</strong><small>{item.kind} · {item.region}</small><a href={item.url} target="_blank" rel="noreferrer">{item.url}</a><p>{item.reason}</p></div>)}<button className="button dark" onClick={confirmSources} disabled={busy}>确认并加入检索范围</button></div>}
        </section>
      </aside>
      <section className="main-column">
        <div className="refresh-banner"><div><p className="step">MANUAL REFRESH</p><h2>{sourceReadiness === "ready" ? "来源已就绪" : sourceReadiness === "waiting" ? "等待首次成功刷新" : "尚未启用来源"}</h2><p>{sourceReadiness === "empty" ? "至少启用一个来源后即可检索。" : `${checkedSources.length}/${enabledSources.length} 个来源已成功读取；刷新只访问已启用来源。`}</p></div><button className="button refresh-button" onClick={refresh} disabled={busy || enabledSources.length === 0}><span>{busy ? "处理中…" : "检索刷新"}</span><b>↻</b></button></div>
        {error && <div className="alert error">{error}</div>}{message && !message.startsWith("为以下关注对象") && <div className="alert">{message}</div>}
        <div className="filter-strip"><b>地区</b>{["CN", "HK", "MO", "TW"].map((region) => <button type="button" key={region} className={selectedRegion === region ? "active" : ""} aria-pressed={selectedRegion === region} onClick={() => setSelectedRegion(selectedRegion === region ? "" : region)}>{region}</button>)}{(selectedEntityId || selectedRegion) && <button type="button" className="clear-filters" onClick={() => { setSelectedEntityId(""); setSelectedRegion(""); }}>清除筛选{selectedEntityId ? ` · ${entityById.get(selectedEntityId)?.name || "对象"}` : ""}</button>}</div>
        <div className="tabs" role="tablist">{tabs.map((item) => <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{item === "events" ? "活动线索" : item === "sources" ? "来源管理" : "公开资料摘要"}<span>{item === "events" ? visibleFindings.length : item === "sources" ? workspace.sources.length : workspace.dossier.length}</span></button>)}</div>
        {tab === "events" && <div className="findings">{groups.map(([title, items]) => <section className="finding-group" key={title}><div className="group-heading"><h3>{title}</h3><span>{items.length.toString().padStart(2, "0")}</span></div>{items.length ? items.map((item) => { const source = workspace.sources.find((row) => row.id === item.sourceId); return <article className="finding-card" key={item.id}><div className="finding-line"><span className={`status-dot ${item.verification}`} />{entityById.get(item.entityId)?.name || "未知对象"}<time>{new Date(item.capturedAt).toLocaleString()}</time></div><h4><a href={item.url} target="_blank" rel="noreferrer">{item.title}</a></h4><p>{item.summary}</p><div className="finding-meta"><span>{item.dateStatus === "unknown" ? "活动日期待人工核实" : `${item.startAt || "日期未标"}${item.endAt && item.endAt !== item.startAt ? ` — ${item.endAt}` : ""}`}</span><span>{(item.regions?.length ? item.regions : source?.region ? [source.region] : []).join(" / ") || "地区未确认"}{item.regionBasis === "source" || !item.regionBasis ? " · 按来源地区" : item.regionBasis === "content" ? " · 原文标注" : ""}</span><span className={`verification-label ${item.verification}`}>{item.verification === "confirmed" ? "已核实" : item.verification === "disputed" ? "有冲突" : item.verification === "expired" ? "已过期" : "待人工核实"}</span><a href={item.url} target="_blank" rel="noreferrer">活动原文 ↗</a></div><details className="finding-review"><summary>人工核实</summary>{(() => { const draft = dateDrafts[item.id] || { startAt: item.startAt || "", endAt: item.endAt || "" }; return <><div className="review-controls"><label>开始日期<input type="date" value={draft.startAt} onChange={(event) => setDateDrafts((all) => ({ ...all, [item.id]: { ...draft, startAt: event.target.value } }))} /></label><label>结束日期<input type="date" value={draft.endAt} onChange={(event) => setDateDrafts((all) => ({ ...all, [item.id]: { ...draft, endAt: event.target.value } }))} /></label><label>核实状态<select value={item.verification} onChange={(event) => updateFinding(item, { verification: event.target.value as Finding["verification"] })}><option value="unreviewed">待人工核实</option><option value="confirmed">已核实</option><option value="disputed">有冲突</option><option value="expired">已过期</option></select></label></div><div className="review-actions"><small>系统尝试提取原文日期；无法读取或规则含义不明确时，请打开活动原文核对。</small><button type="button" className="button outline" disabled={busy} onClick={() => updateFindingDates(item, draft.startAt, draft.endAt)}>保存核实结果</button></div></>; })()}</details></article>; }) : <p className="empty-note">刷新后，符合此时间范围的线索会显示在这里。</p>}</section>)}</div>}
        {tab === "sources" && <div className="source-list"><div className="source-summary"><b>{sourceReadiness === "ready" ? "已就绪" : sourceReadiness === "waiting" ? "等待成功刷新" : "没有已启用来源"}</b><span>{enabledSources.length} 个已启用 · {checkedSources.length} 个成功读取</span></div>{listedSources.map((source) => <article className="source-row" key={source.id}><div><span className={source.enabled ? "source-state on" : "source-state"}>{source.enabled ? (source.lastSuccessAt ? "已启用 · 已读取" : "已启用 · 等待刷新") : "未启用"}</span><h3>{source.publisher} · {entityById.get(source.entityId)?.name || ""}</h3><p>{source.reason}</p><a href={source.url} target="_blank" rel="noreferrer">{source.url} ↗</a><small>{source.lastSuccessAt ? `最近成功读取 ${new Date(source.lastSuccessAt).toLocaleString()}` : "尚未成功读取"}</small><button className="button outline source-toggle" disabled={busy} onClick={() => toggleSource(source)}>{source.enabled ? "暂停刷新" : "确认并启用"}</button></div></article>)}{!listedSources.length && <p className="empty-note">没有匹配来源。完成 AI 来源交接后，候选来源会列在这里。</p>}</div>}
        {tab === "dossier" && <div className="dossier"><div className="notice"><b>资料参考，不代替判断。</b> 活动刷新不会搜索争议。调查任务会交给具备联网能力的 AI；公司主页可用于成果或当事方回应，但争议发现应优先查监管、司法、消费者保护、行业组织和独立新闻来源。报道、指称不等同于事实；未查到资料也不代表没有争议。</div><section className="investigation-box"><h3>生成公开资料调查任务</h3><label>关注对象<select value={dossierEntityId} onChange={(event) => { setDossierEntityId(event.target.value); setInvestigationPrompt(""); }}><option value="">选择人物或品牌</option>{workspace.entities.filter((entity) => entity.type !== "organization").map((entity) => <option key={entity.id} value={entity.id}>{entity.name} · {entity.regions.join("/")}</option>)}</select></label><button className="button dark" disabled={!dossierEntityId} onClick={() => { const entity = entityById.get(dossierEntityId); if (entity) setInvestigationPrompt(investigationPromptForEntity(entity)); }}>生成调查任务</button>{investigationPrompt && <><textarea aria-label="公开资料调查任务" readOnly value={investigationPrompt}/><button className="button outline" onClick={() => navigator.clipboard?.writeText(investigationPrompt)}>复制调查任务交给联网 AI</button><p className="muted">建议按任务中说明的近 36 个月范围调查；重大历史事项和仍在持续的案件可补充。导入前请打开原文核对对象身份、事件阶段和回应。</p></>}</section><label>粘贴 AI 整理后的资料 JSON<textarea value={dossierText} onChange={(event) => setDossierText(event.target.value)} placeholder={'{"schemaVersion":1,"entityName":"...","items":[...]}'}/></label><button className="button orange" onClick={importDossier}>校验并导入资料</button>{listedDossier.map((item) => <article className="finding-card dossier-card" key={item.id}><div className="finding-line">{entityById.get(item.entityId)?.name}<span className="evidence-tag">{item.reviewStatus === "checked" ? "已复核" : item.reviewStatus === "disputed" ? "有争议" : item.reviewStatus === "closed" ? "已结案/结束" : "待复核"}</span><time>事件 {item.eventAt || "日期未知"} · 发布 {item.publishedAt || "日期未知"}</time></div><h4>{item.title}</h4><p>{item.summary}</p><p className="muted">资料类型：{item.kind === "achievement" ? "成果记录" : "争议/风险线索"} · 证据：{item.evidenceStatus} · 最近复核：{item.lastReviewedAt || "未记录"}</p>{item.responseSummary && <p><b>回应/更正：</b>{item.responseSummary}</p>}<div className="finding-meta"><a href={item.url} target="_blank" rel="noreferrer">打开资料原文 ↗</a><a href={workspace.sources.find((source) => source.id === item.sourceId)?.url} target="_blank" rel="noreferrer">打开发布者主页 ↗</a>{item.responseUrl && <a href={item.responseUrl} target="_blank" rel="noreferrer">打开回应/更正 ↗</a>}</div></article>)}</div>}
      </section>
    </div>
    <footer className="app-footer"><span>ENDORSMENT RADAR · LOCAL WORKSPACE</span><span>来源由你确认 · 刷新由你触发 · 数据保存在本机</span></footer>
  </main>;
}
