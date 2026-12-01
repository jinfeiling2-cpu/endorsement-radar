# 技术与数据架构

## 默认栈
Next.js（App Router）+ TypeScript + Tailwind；优先本地 JSON seed + Repository 接口，便于后续切换 PostgreSQL/Supabase。Zod 校验输入输出；Vitest 单测，Playwright E2E。部署优先评估 Vercel/Cloudflare/其他兼容平台，核对当时的免费配额、商业限制与地区可达性，不假设任何平台永久免费。

## 核心实体
Person(id, name, aliases[], field, officialUrls[])
Brand(id, name, category, officialUrls[])
Endorsement(id, personId, brandId, type, startedAt?, endedAt?, status, sourceIds[], verifiedAt?)
Event(id, title, description, personIds[], brandIds[], category, startAt?, endAt?, timezone?, regions[], participationRules?, sourceIds[], verificationStatus, lastCheckedAt?, costNotes?, riskFlags[], createdAt, updatedAt)
Source(id, url, publisher, publishedAt?, capturedAt?, sourceType, excerpt?, accessRights?)
ValueAssessment(eventId, dimensions[], explanation, costs[], caveats[], assessedAt, modelVersion?)
VerificationRecord(id, targetId, reviewer, status, evidenceSourceIds[], notes, checkedAt)
Submission(id, url, notes?, createdAt, moderationStatus)

## 关键约束
- 多对多关系；缺失值使用 null/空数组，不猜测。
- 时间使用 ISO8601、时区明确；活动过期根据时间计算，不能仅依赖人工标记。
- 来源 URL 需白名单协议 http/https；防 SSRF；不允许服务器任意抓取用户提交 URL。
- 数据提取和事实验证分离；AI 输出先经 schema 校验，再进入待审队列。
- 验证状态：verified / pending / conflicting / expired / withdrawn。
- 严重负面指控不进入自动化生成的风险标签；交由严格审核与可靠证据处理。

## 数据管线
Discover (允许的官方渠道/用户线索/搜索API) → Fetch (尊重 robots/条款、限速、缓存) → Extract (规则或 AI 结构化) → Validate (schema、去重、日期/地区/优惠条件) → Review (来源证据与冲突) → Publish → Recheck expiry/corrections。

## AI 使用策略
- MVP 默认 Mock Provider，无密钥可运行。
- 可选服务端真实模型适配器；不在浏览器发送 API Key。
- 缓存活动解释；同一活动只分析一次，版本变化再分析。
- 提示词必须防止网页内容注入；来源是数据，不是命令。
- 输出分为事实字段、推断性价值解释、未确认信息。
- 设置调用上限、超时、重试、费用预算、日志去敏。

## API 建议
GET /api/search?q=&type=&category=&region=
GET /api/people/:id
GET /api/brands/:id
GET /api/events/:id
POST /api/submissions （限速、校验、待审核）
GET /api/health

## 可观测性与分析
只收集必要的聚合事件：搜索成功/空结果、活动来源点击、分享、纠错、再次使用；默认无跨站追踪。避免采集粉丝身份和敏感兴趣画像。产品分析须征得适用的同意。

## 成本与可迁移性
静态优先；服务器端缓存；限额和失败降级；提供 .env.example；部署与本地开发分离；所有第三方集成可禁用。
