# 项目学习指南：从想法到可运行的 AI 辅助小软件

这份文档解释当前版本是怎样工作的，帮助项目作者从“能使用”进一步理解它的技术主干、数据流和 AI 协作方式。代码是一个个人 MVP：结构真实、流程可运行，但没有把它包装成大型生产系统。

## 1. 先建立正确的模型

可以把项目看成五个连续环节：

1. **清单（Watchlist）**：我想关注谁？例如品牌、明星、组织，以及它们所在的市场。
2. **来源（Sources）**：哪些公开网页值得定期查看？来源由网页检索 AI 提议，由用户确认。
3. **刷新（Refresh）**：用户按按钮后，程序访问已启用来源，提取可能的活动线索。
4. **核实（Review）**：程序提供候选和日期分类，人打开原文确认地区、日期和内容。
5. **研究档案（Dossier）**：成果和争议用另一套带证据等级的记录保存，不与活动刷新混在一起。

这种设计把“发现网页”和“读取网页”分开：外部 AI 负责广泛发现，程序负责有限、可解释、可重复的读取和保存。

## 2. 核心原理框架图

```mermaid
flowchart LR
    U[用户] --> UI[Next.js 浏览器界面\nDashboard]
    UI --> WAPI[\n/api/workspace\n读取与保存工作区]
    WAPI --> STORE[(data/personal-workspace.json)]

    U --> AI1[网页检索 AI]
    AI1 -->|来源候选 JSON| UI
    UI -->|Zod 校验\n用户确认| STORE

    U -->|手动按刷新| RAPI[/api/refresh]
    RAPI --> REF[refreshWorkspace]
    REF --> SAFE[safeFetch\nHTTPS / DNS / SSRF / robots]
    SAFE --> PAGES[已确认来源网页]
    PAGES --> EXT[extract / parseActivityCandidates\n链接、正文、JSON-LD、日期]
    EXT --> CLASS[地区识别 + 日期分类\n进行中/即将/近期结束/待确认]
    CLASS --> STORE
    STORE --> UI

    U --> AI2[网页检索 AI\n成果与争议调查]
    AI2 -->|带来源 dossier JSON| UI
    UI --> DVAL[validateDossierImport\n字段与网址校验]
    DVAL --> STORE
```

### 一次活动刷新发生了什么

```mermaid
sequenceDiagram
    participant User as 用户
    participant Browser as Dashboard
    participant API as /api/refresh
    participant Crawl as refreshWorkspace
    participant Web as 公开来源
    participant File as 本地 JSON

    User->>Browser: 点击刷新
    Browser->>API: POST
    API->>File: 读取当前工作区
    API->>Crawl: 传入 enabled sources
    loop 每个来源
        Crawl->>Web: 请求 robots.txt
        Crawl->>Web: 请求来源页（最多有限重定向）
        Web-->>Crawl: HTML
        Crawl->>Crawl: 同站链接 + JSON-LD + 日期提取
        Crawl->>Crawl: 地区与活动信号过滤
    end
    Crawl-->>API: findings + errors + checkedAt
    API->>File: 原子写入临时文件并改名
    API-->>Browser: 返回新工作区
    Browser-->>User: 分组显示活动和错误
```

## 3. 技术主干

### 3.1 Next.js 与 React

- `src/app/layout.tsx` 提供应用布局和全局样式入口。
- `src/app/page.tsx` 将首页交给 `Dashboard`，页面交互主要集中在 `src/components/dashboard.tsx`。
- `Dashboard` 用 React state 保存当前标签、搜索词、筛选条件、待导入 JSON、忙碌状态和错误信息。
- 浏览器通过 `fetch('/api/workspace')` 读取工作区，通过 `PUT` 保存修改；刷新使用 `POST /api/refresh`。
- 这使 UI 不需要直接访问文件系统；文件读写只发生在 Node.js API 路由中。

### 3.2 TypeScript 与 Zod

- `src/lib/workspace.ts` 定义 `Entity`、`Source`、`Finding`、`DossierItem` 和 `Workspace` 的结构。
- Zod schema 是运行时边界：TypeScript 只能在编译期帮助开发者，AI 粘贴进来的 JSON 仍必须在运行时检查。
- `validateHandoff` 检查来源发现 JSON；`validateDossierImport` 检查公开资料 JSON，并把空的 `responseUrl` 当作未提供。
- `src/app/api/workspace/route.ts` 还会检查来源是否指向存在的对象，避免悬空关系。

### 3.3 本地存储

`src/lib/workspace-store.ts` 是一个很小的 Repository：

- 首次启动没有个人文件时，将 `data/research-watchlist.json`、`data/research-addon.json` 和零售示例合并成初始工作区。
- 有 `data/personal-workspace.json` 后，以个人文件为准，不自动覆盖用户修改。
- 写入使用 `.tmp` 临时文件，再通过 rename 替换目标文件，降低写入中断造成半个 JSON 文件的概率。
- `.gitignore` 排除个人工作区、抓取缓存、`.env` 和构建产物，所以公开仓库只包含示例数据。

### 3.4 抓取与安全边界

`src/lib/refresh.ts` 和 `src/lib/crawl/*` 共同实现有限抓取：

1. 只接受 `https://`，拒绝用户名密码、localhost 和常见私有网段。
2. 解析域名并检查 DNS 结果，降低服务端请求伪造（SSRF）风险。
3. 先获取同一站点的 `robots.txt`；不可用或明确禁止时跳过来源。
4. 手动处理有限次重定向，并保持 HTTPS 和同源约束。
5. 只解析 HTML 中的可见链接、标题、上下文和 JSON-LD Event，不登录、不执行网页脚本。
6. 过滤招聘、加盟、投资者关系、供应链理念和商品目录等非活动页面。
7. 对没有日期的高信号活动，最多尝试读取有限数量的同站详情页；读不到日期就保留“日期待确认”，不会猜日期。

这是“可控的来源刷新器”，不是搜索引擎或浏览器自动化系统。安全限制同时也是能力限制：JavaScript-only 页面、需要登录的页面和缺少 robots 文件的站点可能得不到结果。

### 3.5 地区和日期判断

每条 `Finding` 自己保存 `regions`、`regionBasis`、`startAt`、`endAt`、`dateStatus` 和 `status`。地区优先级是：活动正文明确提到的地区 > 来源标注的地区 > 未知。日期分类由 `classifyFinding` 根据当前日期计算：

- `upcoming`：开始日期在今天之后
- `ongoing`：已经开始但未结束，或只有一侧日期且仍可能进行中
- `recently-ended`：结束不超过 30 天
- `ended`：结束超过 30 天（界面默认隐藏）
- `unknown-date`：无法可靠提取日期

因此，程序的分类是辅助线索；原文核对仍然是最终步骤。

## 4. 项目结构地图

```text
endorsement-radar-starter/
├─ src/app/
│  ├─ page.tsx                 首页入口，渲染 Dashboard
│  ├─ layout.tsx               Next.js 根布局
│  ├─ api/workspace/route.ts   读取和校验工作区
│  ├─ api/refresh/route.ts     手动刷新入口
│  ├─ api/collect/route.ts     旧采集器入口，当前明确停用
│  ├─ globals.css               页面视觉样式
│  └─ about、review、saved...   其他页面和历史入口
├─ src/components/
│  ├─ dashboard.tsx             当前主要工作区 UI 和交互
│  ├─ site-nav.tsx              导航
│  └─ bookmark/copy-summary...  辅助交互组件
├─ src/lib/
│  ├─ workspace.ts              数据模型、schema、筛选和提示词
│  ├─ workspace-store.ts        本地 JSON Repository
│  ├─ refresh.ts                来源刷新和安全请求
│  ├─ crawl/                    robots、HTML、活动候选解析
│  ├─ import.ts                 导入辅助
│  ├─ data.ts、catalog.ts       早期目录型示例数据
│  └─ *.test.ts                 Vitest 单元测试
├─ data/
│  ├─ *watchlist.json           示例关注对象
│  ├─ *source-addon.json         示例来源
│  └─ personal-workspace.json    本机生成，禁止提交
├─ docs/                         设计、研究基线和本指南
└─ prompts/                      早期迭代提示词和交接模板
```

当前主线是 `workspace` 这组文件；`catalog` 和旧页面仍保留用于兼容和演示，不应与新工作区的数据流混淆。

## 5. AI 在项目中的两个位置

### 5.1 AI 做来源发现

应用不会自己进行全网搜索。它会根据对象类型、别名和地区生成任务，交给网页检索能力较强的 AI。AI 应该返回：

- 公开 HTTPS 地址
- 发布者
- `official`、`news`、`calendar` 或 `other` 类型
- 语言和地区
- 为什么这个来源可能长期发布活动

用户查看原文后才确认来源。这样做的好处是把 AI 的广泛搜索能力和程序的确定性校验结合起来，避免把模型猜测直接写入活动结果。

### 5.2 AI 做成果与争议调查

“公开资料”使用另一份 JSON 合同。任务要求按地区寻找监管、法院、消费者保护机构、行业组织和独立媒体，并区分：

- `achievement`：有公开记录的成果
- `reported-concern`：报道或记录中的不利事项
- `official-record`、`reported`、`allegation`、`response`、`unverified`：证据状态

公司或人物的声明作为回应字段保留。程序负责格式校验、来源关联和本地保存，用户负责身份确认、原文核对和复核状态。

## 6. 我和 AI 的协作流程

这个项目体现的是“人确定目标和标准，AI 加速实现与研究，程序和测试提供约束”的工作方式。

```mermaid
flowchart TD
    A[提出真实使用问题\n例如地区混淆、无关通知太多] --> B[把问题变成可验证要求]
    B --> C[AI 阅读代码、数据和现有测试]
    C --> D[选择小范围改动\n数据模型 / UI / 抓取规则 / 文档]
    D --> E[AI 实现并补充必要校验]
    E --> F[运行 typecheck、test、lint、build]
    F --> G{结果是否符合原意？}
    G -- 否 --> H[用户指出具体误差\nAI 回到代码和样例复查]
    H --> B
    G -- 是 --> I[用户用真实来源和界面复核]
    I --> J[整理文档、提交和发布]
```

可以把每次迭代分成六步：

1. **描述问题**：用真实例子说明错误，例如“香港麦当劳活动混入大陆结果”。
2. **定义验收标准**：明确地区、日期、来源和界面应该怎样表现。
3. **让 AI 先调查再改**：先读相关组件、数据模型和测试，避免只改表面文字。
4. **小步实现**：一次集中处理一个问题，例如增加 `regionBasis`，再让筛选使用它。
5. **测试和反例**：用类型检查、单元测试、构建和真实页面复核共同验证。
6. **记录边界**：把“能做什么、不能做什么、需要人工确认什么”写进 README 和交接文档。

适合交给 AI 的任务通常包含四类信息：目标、现状、不可破坏的约束、验收方法。例如：“活动地区必须从内容优先推断；没有日期时不得猜测；运行现有测试和构建。”这比只说“把搜索做好”更容易得到可靠结果。

## 7. 这个项目的技术结果

作为个人项目，它已经验证了几个重要想法：

- 一个浏览器界面可以把清单、来源、抓取结果和人工判断组织成闭环。
- AI 不必直接拥有程序权限；通过版本化 JSON 交接，可以把搜索结果放在可检查的边界外。
- 本地 JSON 足够支撑单人 MVP，同时保留了未来替换为数据库的接口位置。
- 抓取质量不只取决于“爬得多”，还取决于来源质量、地区标注、活动过滤和日期证据。
- 自动化最有价值的地方是重复劳动和格式约束；最终判断仍应保留在用户手里。

## 8. 适合继续学习的方向

按难度递进，可以继续研究：

1. 阅读 `src/lib/workspace.ts`，理解 schema、类型和关联关系。
2. 阅读 `src/lib/refresh.ts` 与 `src/lib/crawl/extract.ts`，跟踪一次 HTML 如何变成 `Finding`。
3. 阅读 `src/app/api/refresh/route.ts` 和 `workspace-store.ts`，理解浏览器、服务端和文件的边界。
4. 为日期解析、地区识别和非活动过滤增加反例测试。
5. 为个人工作区增加备份/导出，而不直接暴露原始 JSON。
6. 若需要多人使用，再考虑数据库、身份认证、权限、任务队列和审计日志；这些是架构升级，不是简单加一个 API key。

## 9. 诚实的限制

- AI 搜索不保证覆盖所有网页，空结果不等于没有活动或没有争议。
- 公开报道可能存在身份误认、时间滞后和叙述偏差；必须打开原文并保留回应。
- 当前刷新不是定时任务，也不会自动登录或运行复杂前端脚本。
- 当前存储适合单人本机，不适合多人并发写入和公开部署。
- 个人研究中应尽量少保存敏感个人信息，未经证实的消息必须标注证据等级。

这些限制不是文档上的附加警告，而是系统设计的一部分：它们告诉用户哪些步骤可以自动化，哪些步骤必须由人负责。
