# Implementation Plan

## Repository audit
- Existing repository is documentation-first; no application source or package manifest exists.
- Target stack: Next.js App Router, TypeScript, Tailwind, local JSON seed, repository abstraction, Zod, Vitest, Playwright.

## Milestones
- [x] Audit requirements and define scope.
- [x] Scaffold runnable Next.js MVP and seed domain model.
- [x] Implement search, filters, event/person/brand details, evidence, bookmarks, sharing, submission flow.
- [x] Add schemas, repository queries, status/timezone/cost/value logic. Official JSON import rejects an incomplete batch. AI provider stays unused; no key required.
- [x] Add unit tests for alias search, expiry, expiring window, private URLs and import rejection.
- [x] Prepare deployment docs, changelog, README and `.env.example`. No public deployment.

Still out of scope: paid search APIs, social-platform collection, accounts, reminders, and a hosted review desk.

## Risk register
| Risk | Mitigation |
|---|---|
| Demo data mistaken for live facts | Persistent DEMO label and source/verification fields. |
| Stale or conflicting promotions | Explicit verification states, timestamps, caveats and no invented claims. |
| Unsafe submitted URLs | Validate http/https only, reject localhost/private hosts, queue for review. |
| No AI credentials | Mock provider remains default; no browser API keys. |
| Hosting assumptions | Document options and current limits; no public deployment without approval. |

## Required human input
- No input is required for local implementation or testing.
- Public deployment, paid services, accounts, real API keys and production data sources require approval later.

## Acceptance approach
- Unit tests for repository filters, status and URL validation.
- Build/typecheck/lint checks.
- Playwright smoke flow where browser tooling is available.
