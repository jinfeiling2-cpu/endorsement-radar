# Changelog

## 2026-12-01 (dossier import validation)
- Treat an empty optional response URL as omitted so a batch with blank `responseUrl` values can import.
- Report the first invalid dossier item and field in the UI instead of a generic schema error.

## 2026-12-01 (public-record investigation)
- Added an investigation task generator separate from activity refresh, with regional directions for regulators, courts, consumer protection, industry groups, and independent newsrooms; company statements are treated as responses rather than the controversy-discovery source.
- Expanded dossier imports with event date, review status, response/correction summary and link, and last-reviewed date; the UI displays these distinctions and original source links.
- Documented a default 36-month lookback, corroboration expectations, neutral procedural language, and the rule that an empty search does not establish an absence of concerns.

## 2026-11-30 (regional activity quality)
- Added finding-level market tags with content/source/unknown provenance; CN/HK/MO/TW filters use the activity market rather than every market assigned to its brand.
- Scanned beyond the first 30 page links before filtering, so brand navigation no longer hides later activity articles; rejected generic promotion/navigation leads, extracted JSON-LD Event dates and locations, expanded same-host detail checks to 30, and recovered descriptive collection names from generic campaign buttons.
- Added an official Starbucks Hong Kong online-store source after confirming the official HK site links to seasonal collection pages and the storefront robots.txt explicitly permits public crawling. These are seasonal product collections, not verified discounts or dated in-person events.
- Added regression coverage for mainland/Hong Kong separation, explicit cross-market content, unknown legacy-market fallback, generic navigation filtering, JSON-LD dates, and Hong Kong campaign slugs.

## 2026-11-29 (quality review)
- Removed the repeated step-by-step homepage banner and shortened the intro copy.
- Kept a compact three-step quick-start strip below the homepage search.
- Added a collapsible watchlist with type filtering and name/type/source-count sorting.
- Replaced the source readiness question with explicit empty, waiting-for-first-successful-refresh, and ready states; successful reads have their own timestamp so old refresh attempts are not mistaken for a success.
- Added finding-level human review controls to save activity dates and verification status, recalculating date groups after edits.
- Opened four McDonald's China official articles and corrected the breakfast promotion (2026-11-02 to 2026-12-31), Fuzhou activity end date (2026-11-22), Tianjin restaurant opening date (2026-11-10), and a fire-safety lead whose article did not establish a unified date range.

## 2026-11-29
- Corrected activity dates: a lone listing date stays unknown, explicit ranges are parsed, and activities remain ongoing through the stated end day.
- Added a capped same-host detail-page check (maximum eight per refresh at the time) under the existing HTTPS, robots, and redirect safeguards.
- Filtered obvious corporate, recruitment, franchise, investor, supply-chain, and product-catalogue noise from activity leads; cleaned 37 such generated workspace entries and cleared publication-date-only ranges.
- Added a prominent quick-start guide, clickable watchlist filtering, and CN/HK/MO/TW event filters.
- Expanded tests for date ranges, end-day boundaries, noise filtering, and combined entity/region filters.

## 2026-11-28
- Added 46 consumer-facing restaurant, tea/coffee, fashion, and beauty brand targets with Chinese search aliases; the starter workspace now has 131 unique targets.
- Added ten official retail sources after HTTP and robots.txt checks; they are available for manual refresh and do not imply current campaigns.
- Kept activity evidence conservative: source expansion does not create activity records.
- Extended seed validation and documented how existing personal workspaces are preserved.

## 2026-11-26
- Expanded the starter watchlist to 85 unique mainland China/Hong Kong/Macau/Taiwan and global targets, added 19 disabled source candidates, one currently upcoming Macau activity, and one source-attributed Zheng Qinwen achievement lead; documented reachability and research limits.
- Added entity aliases and global search across targets, source descriptions, findings, and dossier summaries, plus a manual source enable/disable control.
- Added a local personal workspace for watchlists, versioned AI source handoff, human-confirmed sources, manual refresh, activity date groups, and cited public dossier imports.
- Added an example watchlist without endorsement or allegation assertions and documented local operation and AI JSON formats.
- Added validation tests for handoff data and date classification.

## Unreleased
- Added Hong Kong official pages for McDonald's and Huawei, and labeled each lead with the site market and any place named in the text. Mainland pages and copy that excludes Hong Kong stay out of the Hong Kong view.
- Added a one-click whitelist collector for registered brand news pages. Fresh offers and endorsement leads stay pending and are not published to the home list.
- Added person and brand pages, plus endorsement relationships that can exist without a single event.
- Added local bookmarks, share summaries with restrictions and sources, a 14-day expiry filter, and a browser-only review queue.
- Added validated import of 12 sports-endorsement records taken from official pages, with short excerpts and source links.
- Audited product requirements and created implementation plan/risk register.
- Added a runnable Next.js App Router MVP with responsive Chinese UI.
- Added local demo entities, evidence fields, multi-entity relationships, search and filters.
- Added event detail pages with verification, expiry, costs, risks, value explanation and source links.
- Added safe submission flow, URL validation, About/Method page and deployment notes.
- Added repository safeguards and unit tests for search, expiry and submission URL handling.
- Validation attempted: `npm install --offline` blocked because required packages are not cached; typecheck, unit tests and build require dependency installation.

## 2026-11-30 (search and watchlist controls)
- Made global search matches visible for watched entities and current activity leads; typing a query opens the watchlist automatically and entity chips apply the entity filter.
- Added a short hint that watchlist entries can be clicked to filter activity leads.
- Added confirmed deletion of an entity together with its sources, findings, and dossier entries to prevent orphaned workspace records.
