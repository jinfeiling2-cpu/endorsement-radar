# 当前架构索引

当前实现是一套 Next.js App Router + React + TypeScript 的本地优先单人工作区。完整的技术解释、核心原理图、数据流和 AI 协作流程见 [`PROJECT_GUIDE.md`](PROJECT_GUIDE.md)。

## 主链路

```text
浏览器 Dashboard
  -> /api/workspace -> data/personal-workspace.json
  -> /api/refresh -> refreshWorkspace
       -> HTTPS / DNS / SSRF / robots 检查
       -> 同站 HTML、链接、JSON-LD 和日期解析
       -> 地区识别、活动信号过滤、日期分类
       -> 写回本地工作区
```

来源发现和公开资料调查不由本应用进行全网搜索，而是由外部网页检索 AI 产出版本化 JSON；应用通过 Zod 校验，用户检查原文并确认后才保存或启用。

## 当前实现中的关键文件

| 区域 | 文件 | 职责 |
| --- | --- | --- |
| UI | `src/components/dashboard.tsx` | 关注清单、来源交接、筛选、刷新、核实、公开资料导入 |
| API | `src/app/api/workspace/route.ts` | 读取和校验工作区，保存实体和来源 |
| API | `src/app/api/refresh/route.ts` | 手动触发来源刷新并写回结果 |
| 模型 | `src/lib/workspace.ts` | Zod schema、TypeScript 类型、筛选、提示词和状态分类 |
| 存储 | `src/lib/workspace-store.ts` | 示例数据合并、本地 JSON 读写和原子替换 |
| 抓取 | `src/lib/refresh.ts` | 安全请求、来源读取、详情页补充和刷新编排 |
| 解析 | `src/lib/crawl/extract.ts` | HTML、链接、JSON-LD、地区和日期提取 |
| 测试 | `src/lib/*.test.ts`、`src/lib/crawl/*.test.ts` | 工作区、导入、筛选和抓取规则测试 |

## 旧代码边界

`src/lib/catalog.ts`、`src/lib/repository.ts` 和部分早期目录页面仍作为历史示例保留。旧的 `/api/collect` 采集器入口当前返回 `410`，提示使用手动确认来源的 `/api/refresh`，不会绕过新的安全和人工确认流程。

## 未来替换点

- 把 `workspace-store.ts` 从 JSON Repository 替换为 SQLite 或带用户隔离的数据库。
- 增加登录、权限、任务队列、速率限制和审计日志后再考虑多人服务。
- 若需要复杂网页，应增加受控浏览器渲染和明确的资源、合规限制，而不是简单放宽抓取器。
- 若要持续调查公开资料，应设计可追溯的版本、引用和人工复核，而不是把 AI 输出直接当成事实。
