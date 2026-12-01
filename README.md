# Product README

代言价值雷达（Endorsement Radar）是一个消费者优先的中文活动信息 MVP：帮助用户搜索人物、品牌和活动，查看来源、核实状态、参与条件、成本、风险与可能价值。

## 当前状态

已实现：

- Next.js App Router + TypeScript 页面骨架与响应式中文 UI
- 人物页、品牌页，以及独立于单场活动的合作关系
- 搜索（含人物别名）、类别/地区/低消费/即将到期筛选和空结果状态
- 活动详情、来源证据、核实状态、过期判断、时区、成本与价值解释
- 浏览器本地收藏、包含限制和来源的分享摘要
- 线索提交：校验 http/https 与内网地址后进入本机待审队列，不公开
- 官网白名单一键整理：香港（麦当劳、华为）和中国大陆（麦当劳、雀巢、海尔、安踏）以及 On 新闻室。每条标明站点范围和正文地点，默认只看香港去得了的。结果待核对，不写入首页
- 官网新闻稿 JSON 导入；缺来源链接、摘录或核实状态时整批不发布
- 关于与方法页、部署说明、单元测试

演示数据全部明确标注。另有 12 条体育代言记录来自品牌官网或公司新闻稿，只保留短摘录和原文链接，核对日期为 2026-10-30。页面没写的价格和结束日期标为未确认。当前实现不需要 AI API Key，也不抓取社交平台。

## Current product and local use

The current version is a personal, local-first workspace. GitHub stores the source and example watchlist; the server-side refresh runs only on the computer where you start the app. Add an entity, use the versioned AI handoff to find candidate sources, confirm those sources, and press the refresh button when you want a check. See [USER_GUIDE.md](USER_GUIDE.md) and [docs/AI_HANDOFF.md](docs/AI_HANDOFF.md).

The **Public dossier** tab generates a separate research task for achievements and public concerns. It directs web-enabled research toward regional regulators, courts, consumer-protection bodies, industry organizations, and independent newsrooms. Company statements are treated as responses, not as the main source for discovering controversies. Paste the returned JSON into the app and verify original sources before relying on any item. This app does not run general web search or automatically refresh dossier records, and an empty search does not establish that no concerns exist.

The personal workspace is written to `data/personal-workspace.json` when the app runs locally. That file, `.env` files, caches, and build output are excluded by `.gitignore`; only example watchlists and source code should be committed. Do not deploy this local workspace app as a shared public service without adding authentication, persistent storage, and server-side access controls.

The previous catalogue pages and collector are experimental legacy code. The personal watchlist does not publish findings automatically. Example names are not endorsement claims.

The starter watchlist now includes 131 targets, including 46 additional quick-service restaurant, tea/coffee, fashion, and beauty brands in `data/retail-watchlist.json`. Eleven retail sources are included in `data/retail-source-addon.json`; the added Hong Kong Starbucks storefront exposes named seasonal product collections, while ten original retail sites passed the prior reachability and robots checks. This source count does not mean all 131 brands are covered or that any current campaign has been verified. New seed entries load only when no personal workspace file exists. See `docs/RESEARCH_BASELINE.md` for coverage and limits.

Each finding now stores its market separately from the entity's overall markets. Explicit market names in the linked copy take priority; otherwise the confirmed source market is shown as an inference, and unknown markets stay unassigned. CN/HK/MO/TW filters operate on each finding's market, preventing mainland items from appearing as Hong Kong activities merely because the brand operates in both places. The extractor rejects generic navigation links, supports named seasonal links and JSON-LD Event metadata, and checks up to 30 same-host candidate detail pages per refresh, subject to HTTPS, robots.txt, and same-origin redirect checks. Clear recruitment, franchise policy, investor, supply-chain, and catalogue pages are filtered from activity leads. This remains a shallow source crawler, not general web search; JavaScript-only pages, blocked sites, or missing robots files can still yield no results. For people, useful source discovery often starts from management studios/agencies, official event organizers, sports bodies, brand endorsement releases, and verified official accounts; AI discovery and manual confirmation remain part of the workflow.

## Run

```bash
npm install
npm run dev
```

质量检查：

```bash
npm run typecheck
npm test
npm run build
```

如果当前环境无法访问 npm registry，需要先在有网络的环境安装依赖，再运行上述命令；本次自动化运行记录见 `CHANGELOG.md` 和 `DEPLOYMENT.md`。

## 发布边界

本仓库没有执行公开部署。真实数据源、账号、域名、付费服务、API Key、个人数据采集和公开发布都需要项目所有者单独批准。
