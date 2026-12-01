# Deployment Notes

## Local

```bash
npm install
npm run typecheck
npm test
npm run build
npm run start
```

The application uses local seed data and requires no API key. Demo records stay labeled as demos. A separate official batch is imported from `data/official-seed.json`; if any record lacks a source URL, excerpt, or verification status, that whole batch stays unpublished.

Search APIs and social-platform collection are not enabled. There is no scraper for social networks. `/api/collect` only opens the brand pages registered in `src/lib/crawl/whitelist.ts`, checks `robots.txt`, and stores a local cache. Do not add `SEARCH_API_KEY` or a model key until that integration is reviewed. `.env.example` documents the unused names.

## Recommended hosting

Vercel is the simplest fit for this Next.js App Router MVP and supports preview deployments and rollback. Cloudflare Pages is a viable lower-cost alternative if the app is adapted to its Next runtime; validate framework support and regional availability before choosing it. Neither option is a public deployment authorization.

## Environment and release checklist

- No production secrets are required for the current mock implementation.
- Add only server-side provider keys when a reviewed AI/data adapter is introduced; never expose them to browser code.
- Run typecheck, unit tests and production build before release.
- Review source permissions, freshness and privacy policy before adding real data.
- Roll back by redeploying the previous immutable build or reverting the release commit.

## Human approval required

Public deployment, paid services, domains, accounts, real API keys and production data collection require explicit owner approval.
