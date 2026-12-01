# AI Handoff Format

The handoff is versioned JSON. Use HTTPS source URLs and return candidate sources only. The user reviews and confirms candidates before the app enables them.

## Source discovery output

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
      "region": "Global",
      "reason": "Official newsroom with event announcements"
    }
  ]
}
```

`type` is `brand`, `person`, or `organization`. Source `kind` is `official`, `news`, `calendar`, or `other`. Every source requires a publisher and a reason. AI output is untrusted input; the app validates its shape, while the user checks the actual site and confirms it.

## Public dossier output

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

`kind` is `achievement` or `reported-concern`. `evidenceStatus` is `official-record`, `reported`, `allegation`, `response`, or `unverified`. Do not turn allegations into facts, infer guilt, merge people with similar names, or report "no concerns" from an empty search. Include responses and corrections where available. Each item must have a source URL.

The dashboard's **公开资料摘要** tab can generate a separate investigation task for a selected person or brand. This task is not part of activity refresh and does not use the entity's company homepage as the main controversy-discovery source. It points the researcher toward regional regulators, courts, consumer-protection bodies, relevant industry organizations, and independent newsrooms; the company or person's statement is captured as a response. The suggested default lookback is 36 months, with ongoing cases and material historical matters included where relevant. Use evidence-based scope rather than filling a quota.

Optional record fields:

- `reviewStatus`: `needs-review`, `checked`, `disputed`, or `closed`.
- `eventAt`: date the underlying event occurred, distinct from `publishedAt`.
- `responseSummary` and `responseUrl`: the subject's response, correction, or appeal where available.
- `lastReviewedAt`: when a person last opened and checked the original sources.

An AI-generated report is a research lead, not a verified ranking. Confirm identity and original sources before relying on a record. For a contested matter, seek independent corroboration or authoritative primary records, include procedural status and responses, and label allegations as allegations. “No qualifying records found in this search” is not evidence that no concerns exist. The application itself does not run general web search or schedule dossier updates; give the generated task to a web-enabled AI and import its JSON response.

## Refresh scope

Refresh fetches only confirmed source URLs. The current extractor follows same-host links and displays candidates; it is not a general web search engine. It does not log in, execute publisher JavaScript, or bypass restrictions. Date extraction is heuristic; inspect original pages before relying on classifications.
