# AI 交接格式

本应用把外部 AI 当作研究协作者，而不是可信数据源。提示词由应用按对象和地区生成；AI 返回候选 JSON；应用做结构校验；用户打开原文并确认。格式示例和合作过程见 [`PROJECT_GUIDE.md`](PROJECT_GUIDE.md)。

## 来源发现输出

```json
{
  "schemaVersion": 1,
  "entity": {
    "name": "Example Brand",
    "type": "brand",
    "aliases": [],
    "regions": ["Hong Kong"],
    "interests": ["events", "endorsements"]
  },
  "sources": [
    {
      "url": "https://example.org/news/",
      "publisher": "Example Brand newsroom",
      "kind": "official",
      "language": "en",
      "region": "HK",
      "reason": "Official newsroom with event announcements"
    }
  ]
}
```

`type` 是 `brand`、`person` 或 `organization`。来源 `kind` 是 `official`、`news`、`calendar` 或 `other`。每项必须有 `publisher` 和 `reason`。应用验证 JSON 形状、HTTPS 地址和对象匹配；用户仍要打开网站检查内容、地区和用途后再启用。

## 成果与争议资料输出

```json
{
  "schemaVersion": 1,
  "entityName": "Example Person",
  "items": [
    {
      "title": "Source-grounded headline",
      "url": "https://news.example.org/article",
      "summary": "A neutral summary that distinguishes documented facts from claims.",
      "kind": "reported-concern",
      "evidenceStatus": "reported",
      "publishedAt": "2026-04-12",
      "sourceUrl": "https://news.example.org/article",
      "publisher": "Example News"
    }
  ]
}
```

`kind` 是 `achievement` 或 `reported-concern`。`evidenceStatus` 是 `official-record`、`reported`、`allegation`、`response` 或 `unverified`。可选字段有 `reviewStatus`、`eventAt`、`responseSummary`、`responseUrl` 和 `lastReviewedAt`。每项都要有原文 URL 和发布者。

## 调查原则

- 对争议优先查询监管部门、法院/裁判文书、消费者保护机构、相关行业组织和独立新闻媒体。
- 公司或人物的主页、声明适合核实成果或记录回应，不是发现争议的主要来源。
- 不得把指控改写成已证实事实，不得推断有罪，不得合并同名人物。
- 对有争议事项，记录程序状态、纠正信息、当事方回应和日期。
- “没有找到符合条件的记录”不等于“没有争议”。
- AI 研究摘要是线索，不是自动红黑榜结论；使用前要核对身份与原文。

应用的“公开资料”标签页会生成单个对象的调查任务。这与活动刷新分开；应用本身不运行通用网页搜索，也不会自动更新 dossier。

## 活动刷新范围

刷新只访问用户确认并启用的来源 URL。当前解析器遵守 HTTPS、DNS/私网地址及 `robots.txt` 检查，检查同站链接和 JSON-LD Event，日期解析属于启发式。它不会登录、执行发布者 JavaScript 或绕过访问限制。网页检索 AI 负责发现候选来源，刷新按钮负责有限读取；原文内容仍需人工核对。
